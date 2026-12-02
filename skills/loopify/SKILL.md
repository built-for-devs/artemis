---
name: loopify
description: "When the person wants a task to run on its own on a cadence or until a condition is met: a scheduled Artemis skill, a Claude scheduled task, a cron job or a self-paced loop in Claude Code, with the right pacing, an idempotent body and a bail-out. Also use when they say '/loopify', 'set up a loop', 'schedule this task', 'run this daily', 'run this weekly', 'cron this', 'make this recurring', 'automate this on a schedule', 'keep this running until X', or the casual 'can this just run every monday'. For writing a new skill, see skillify. For wiring in a tool or API, see toolify."
metadata:
  version: "0.1.0"
  artemis-inputs: "the task to repeat, cadence or stop condition, where output goes"
  artemis-reads: "none"
  artemis-pulls: "artifacts"
  artemis-writes: "artifact, decision"
  artemis-adapters: "none"
  artemis-output-type: "loop-plan"
  artemis-public: "false"
  artemis-decision: "yes_no"
  artemis-source: "coreyhaines31/makerskills skills/loopify @1868b81"
  artemis-license: "MIT"
---

# /loopify — Set up an agent loop

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/loopify`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published, with the Artemis path added.

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** None. `artemis-reads` is `none`: the loop plan depends on the task, not on positioning or audiences. When the loop runs an Artemis skill, that skill reads its own context on every run.
2. **Lists.** `list_artifacts(type: "other")` filtered to the tag `loopify`, for loop plans already saved. A loop that repeats one already registered is an update to that plan, not a second loop.
3. **Memory.** `recall(query: "schedules and loops", scope: "me")` and the same with `scope: "workspace"` when the memory tools exist. Examples that apply: "no runs on Fridays", "reports land Monday".
4. **Rubric.** Look up the workspace rubric for `loop-plan` (conventions, section 5). When there is none, offer the shipped one in `references/loop-plan-rubric.md`.
5. **Shell.** Patterns A to C below (`CronCreate`, `ScheduleWakeup`, `/loop`) need Claude Code. In Claude chat or Cowork, use the Artemis path (Pattern D).
6. **Questions.** Step 0's five questions, asked only when the request and memory don't answer them; confirm what is known in one line.

Where the method writes a state file such as `<vault>/.loopify/<name>-last-run.txt`, an Artemis skill uses Quiver run state instead (the run `get_skill` opens, closed with `run_finished`, and the idempotency keys Quiver builds), and the plan says so. Where it offers to write to `second-brain` outputs, offer `artemis:second-brain`. Where it names `pm`, read `artemis:pm`.

## The Artemis path

Recurring Artemis work runs one of two ways. Pick this before Step 1 whenever the loop body is an Artemis skill.

**Pattern D: a Claude scheduled task from the skill's recipe.** Every schedulable skill ships `skills/<skill>/schedule.md`: the prompt to paste into a Claude scheduled task and its cadence. The prompt loads the skill with `get_skill(name, host: "scheduled")` from the Quiver connector and follows it. Rules every Pattern D loop keeps:

- **Cadence** is one of hourly, daily, weekly, weekdays or manual. Never more often than hourly.
- **The unattended rule.** No person answers during the run: never stop to ask, state each assumption in one line, create decisions for anything that needs a person, carry nothing out (no publish, send, post, schedule or pull request), and finish with `run_finished(run_id, status, summary)` using the `run_id` that `get_skill` returned (with no `run_id`, skip run records; never call `run_started`).
- **Limits.** Each MCP call finishes under 300 seconds and each tool result stays under 150,000 characters. A run that would exceed either splits into smaller runs (one set, one audience, one source per run) or hands the heavy part to a connector such as Treg.

When the skill has no `schedule.md`, draft the recipe to the same shape in the loop plan and say so.

**Pattern E: an artemis-agent job.** For workspaces that self-host the runner (`built-for-devs/artemis-agent`), the loop is a job file with a schedule, the tools the job may use, a timeout and the skill name. The runner keeps the lock and the once-a-day refusal. Draft the job file in the plan; the person adds it to their runner repo.

Patterns A to C below stay the path for loops whose body is not an Artemis skill, or for Claude Code sessions that want a local loop.

## Method

Wizard for going from *"this task should run periodically"* to a working loop with the right pacing, idempotency, and bail-out. Reference: `ScheduleWakeup` (dynamic pacing), `CronCreate` (fixed schedule), and the built-in `/loop` (dynamic self-paced re-entry).

## Step 0 — Confirm what you're looping

Ask if not obvious from context: *"What task should this loop do each iteration?"*

Then get the essentials:

| Question | Why it matters |
|---|---|
| **How often?** | Determines cron vs dynamic vs one-shot |
| **When to stop?** | Bail-out condition — loops must have one |
| **What's the loop body doing?** | Determines idempotency requirements |
| **Where does output go?** | File / notification / commit / nothing |
| **What's the failure mode if it runs twice?** | Idempotency validation |

## Step 1 — Pick the pattern

Three primary patterns. Route by the answer to "how often":

### Pattern A — Cron (fixed schedule)

**Use when**: task runs at predictable intervals — daily at 8am, weekly on Fridays, hourly on the hour.

Tool: `CronCreate` — schedules a recurring task with a cron expression.

```
CronCreate({
  schedule: "0 8 * * *",           // daily at 8am local
  prompt: "<loop body prompt>",
  timezone: "America/Los_Angeles"
})
```

Common cron patterns:
- `0 8 * * *` — daily at 8am
- `0 9 * * 1` — Mondays at 9am
- `0 9 * * 5` — Fridays at 9am
- `0 */2 * * *` — every 2 hours
- `*/15 * * * *` — every 15 minutes

**Trade-offs:**
- ✅ Predictable, human-readable, easy to reason about
- ✅ Best for time-of-day-dependent tasks (morning brief, EOD summary)
- ❌ Runs at the scheduled time even if the last run isn't done — need idempotent body
- ❌ No self-pacing — over-schedules if the task duration varies wildly

### Pattern B — Dynamic pacing (self-scheduled)

**Use when**: task should react to state, not the clock. Monitor-until-condition-met patterns. Waiting on an external event.

Tool: `ScheduleWakeup` — the current run schedules its own next wake-up.

```
ScheduleWakeup({
  delaySeconds: 270,               // stay in cache window (< 5min)
  reason: "checking build status; sleeping under 5min to stay cache-warm",
  prompt: "<same task, re-entered>"
})
```

**Critical delay rules** (from `ScheduleWakeup` docs — internalized in the wizard):

| Delay range | Use for | Cache impact |
|---|---|---|
| **60s–270s** | Active work — polling build, waiting for state that's about to change | Stays in 5-min prompt cache — fast + cheap |
| **300s** ❌ | **DON'T USE THIS** | Worst of both worlds — pay cache miss without amortizing |
| **300s–3600s** | Waiting on something that takes minutes to change | Pay cache miss but justified |
| **1200s–1800s** (20–30 min) | Idle ticks with no specific signal | Default for autonomous loops |

Never pick 300s literally — either drop to 270 (cache stays warm) or commit to 1200+ (cache miss buys longer wait).

**Trade-offs:**
- ✅ Adaptive — sleeps longer when idle, shorter when active
- ✅ Cache-optimal when tuned right
- ❌ Requires the loop body to know when to schedule next (extra logic)
- ❌ Harder to reason about when it'll run

### Pattern C — One-shot loop (until-condition)

**Use when**: task runs until a condition is met, then stops. No recurrence after that.

Tool: `/loop` (built-in) with an exit condition in the prompt itself.

```
/loop
Check if the deploy is healthy. If yes → stop. If no → wait 5 min and check again.
Max 10 iterations. If still failing after 10, alert and stop.
```

**Trade-offs:**
- ✅ Simplest for check-until-condition
- ✅ Bounded — always eventually terminates
- ❌ Not for indefinite recurrence — that's Pattern A or B

## Step 2 — Design the loop body for idempotency

Idempotent = running the loop twice produces the same result as running it once. **Non-negotiable for cron and dynamic patterns** because they'll fire while the previous iteration is still running or partially complete.

Idempotency patterns:

- **Use "already done" markers**: e.g., commit a state file `<vault>/.loopify/<name>-last-run.txt` with the timestamp of last successful run. Loop body checks the timestamp before doing work.
- **Use dedupe keys**: if the loop writes to a DB or file, key by content-hash or timestamp so re-runs are no-ops.
- **Use transactions**: DB writes in the loop body should be atomic — either all commit or all roll back.
- **Query before mutate**: check current state before applying the change. If already applied, skip.

Show the user the loop body draft, highlighting the idempotency check. If none exists, add one.

## Step 3 — Bail-out condition

Every loop needs one. Options:

| Bail-out | When to use |
|---|---|
| **Max iterations** (e.g., stop after 100 runs) | Cron loops — prevents runaway |
| **State-based** (e.g., stop when metric X drops below Y) | Monitoring loops |
| **Time-based** (e.g., stop after 24 hours) | Bounded monitoring |
| **Error-based** (e.g., stop on 3 consecutive failures) | All loops — catches degradation |

If the loop is truly indefinite (e.g., a weekly cron with no end), still add a manual bail-out via `CronDelete`. Document it in the SKILL/loop notes so the user knows how to stop it.

## Step 4 — Set the schedule

Based on the pattern from Step 1:

**Cron (Pattern A):**
```
CronCreate({
  schedule: "<expression>",
  timezone: "<tz>",
  prompt: "<loop body>",
})
```
Report the `cron_id` returned so the user can `CronDelete` later.

**Dynamic (Pattern B):**
Wrap the loop body prompt so it ends with a `ScheduleWakeup` call:
```
<do the work>
Then: ScheduleWakeup({delaySeconds: <tuned per Step 1>, prompt: "<same body>", reason: "<why this cadence>"})
```

**One-shot (Pattern C):**
Just run `/loop <prompt with exit condition>`.

## Step 5 — Verify the first run

Wait for the first iteration (or trigger it manually via `/loop` with the same prompt for a dry-run). Confirm:

- Output landed where expected
- Idempotency check works (run twice — second should be a no-op)
- Bail-out condition would fire correctly if triggered
- Log/notification appears if configured

## Step 6 — Report + follow-ups

Report:
- Pattern picked (A/B/C) + why
- Cron ID or wakeup pattern registered
- Bail-out condition set
- Idempotency mechanism in place
- How to stop the loop (`CronDelete <cron_id>` or "just don't call the wakeup" for dynamic)

Offer:
- *"Save this loop configuration as a skill via `skillify from-chat`?"*
- *"Want to also register a `weekly-review` or `daily-startup` loop while we're here?"*
- *"Should the loop write to `second-brain` outputs when it runs?"*

## Common loop recipes

No recipe files ship with this skill. For a recurring Artemis skill, the recipe is that skill's `schedule.md`, listed under "Schedule recipes" in `docs/SKILLS.md` (for example `skills/weekly-report/schedule.md` for a weekly pulse). A loop plan written for any other loop type (a morning brief, an upstream check, a vault compile, a metric monitor) is saved as a Quiver artifact tagged `loopify` and read back with `list_artifacts` the next time the same loop type comes up.

## Output

- **Deliverable.** A loop plan following `references/loop-plan-template.md`: the task, the pattern picked and why, the loop body with its idempotency check, the bail-out, the schedule (cron expression, wake-up delay, scheduled-task prompt and cadence, or job file), the limits check, how to stop it, and the first-run check. Match the specificity of `references/example-gullwing-docs.md`, not its cadence, skill or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Loop: <task> <YYYY-MM-DD>", skill_used: "artemis:loopify", tags: ["artemis", "loopify", "<skill or task slug>"])`. A change to a loop already saved is `update_artifact` on that plan. The plan records the cron id or the scheduled-task name once the loop is registered, so it can always be stopped.
- **Score.** Against the `loop-plan` rubric, routed by conventions section 6. A recurring loop with no bail-out or no stop path, or a scheduled task more often than hourly, is an automatic low.
- **Ends with.** One `yes_no` decision: "Register the <task> loop as drafted?", with the score, the biggest reason and the evidence link (the skill's `schedule.md` or the plan artifact). On a yes in a Claude Code session, the skill registers it (Step 4) and records the id in the artifact. For Pattern D, a yes is carried out as a handoff: `action: { "skill": "decisions", "params": { "mode": "handoff", "text": "<the scheduled-task prompt and cadence>", "target_url": "<the skill's schedule.md URL>" } }`; the person creates the scheduled task and gives back its link. Nothing is registered before the yes.

## Notes on quality

- **Never pick 300s for `delaySeconds`.** Worst of both worlds. Drop to 270 or commit to 1200+.
- **Every loop needs a bail-out.** Even indefinite ones need a documented manual stop.
- **Idempotency is non-negotiable for cron + dynamic.** Assume the loop will fire twice while a previous iteration is running.
- **Prefer dynamic pacing over over-frequent cron.** Cron every 15 min wastes tokens if the work isn't ready; dynamic pacing scales down when idle.
- **Document the cron_id.** Otherwise the loop is orphaned and hard to stop.
- **Log every iteration briefly** — even a single line ("2026-06-30 08:00 daily-brief: ran, 3 items") makes debugging drift trivial.
- **Loops that touch external APIs need rate-limit respect.** If the vendor has a 100/day limit, don't schedule 500/day.
- **Bounded > unbounded when uncertain.** If unsure whether to run for a week or a month, start with a week — extend after seeing it work.

## Related

- `artemis:skillify`: when the goal is a new skill, not a schedule for one.
- `artemis:toolify`: when the loop needs a tool or API wired in first.
- `artemis:weekly-report`, `artemis:daily-review`, `artemis:listening`, `artemis:ai-visibility`, `artemis:content-recycle`, `artemis:decisions`: the recurring Artemis skills, each with a `schedule.md` recipe.
- `artemis:os-health`: jobs that failed or produced nothing; check it before adding another loop.
- `artemis:second-brain`: when a loop compiles or captures notes.
- `artemis:pm`: when a loop reads boards before writing a brief.
