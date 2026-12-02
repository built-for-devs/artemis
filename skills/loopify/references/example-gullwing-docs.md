# Example: Loop plan for Gullwing Docs

> Match its specificity (the exact prompt, the idempotency check named, a stop path, limits checked), not its cadence, skill or numbers.

One finished loop plan, filled to `loop-plan-template.md`, for an invented company: Gullwing Docs, a hosted docs platform for API companies.

## Title block

# Loop: weekly report for the eng-leads audience

Pattern D (Claude scheduled task) · weekly, Monday · 2026-11-30 · Quiver: artifact "Loop: weekly report eng-leads 2026-11-30"

## 1. The task

| Question | Answer |
|---|---|
| What each run does | Runs `weekly-report` for the `eng-leads` audience: scorecard against the measures, week over week |
| How often | Weekly, Monday (the person's) |
| When it stops | Indefinite; stops on three failed runs in a row (assumed) |
| Where output goes | One Quiver artifact per week; the notification webhook sends the link |
| What happens if it runs twice | Same-day rerun updates the same artifact (conventions section 8) |

## 2. Pattern

D. The body is an Artemis skill that ships `schedule.md`; the workspace has no self-hosted runner; the person uses the Claude app, so Claude Code cron is not available to them. A and B ruled out: they need a Claude Code session left running. C ruled out: this never reaches a done condition. E ruled out: no runner.

## 3. Loop body

```text
Run the Artemis skill weekly-report for the audience "eng-leads". Load it with get_skill(name: "weekly-report", audience: "eng-leads", host: "scheduled") from the Quiver connector and follow the method it returns. This run is unattended: no person will answer. Never stop to ask; state each assumption in one line and continue. Create decisions for anything that needs a person; carry nothing out: no publish, send, post, schedule or pull request. Finish with run_finished(run_id, status, summary) using the run_id get_skill returned.
```

Idempotency: Quiver's same-day rule; a second Monday run updates the artifact already saved.

## 4. Bail-out and stop

| Bail-out | Condition | What happens |
|---|---|---|
| Error | 3 runs in a row finish `failed` | `os-health` flags the job; the person pauses the task |
| State | No measures in context | The skill stops with one `answer` decision naming what's missing |

Stop by hand: delete the scheduled task "Artemis weekly report (eng-leads)" in Claude.

## 5. Schedule and limits

Cadence: weekly, Monday. Timezone: the person's account timezone.

| Limit | Value | Within? |
|---|---|---|
| Runs | once a week | yes |
| Each MCP call | longest is `get_skill`, a few seconds | yes |
| Each tool result | `get_skill` payload about 60,000 characters | yes |

Analytics through PostHog: 4 queries per run, far under its rate limit.

## 6. First-run check

- [ ] An artifact "Weekly report: eng-leads" appears in Quiver on Monday.
- [ ] Running the task again by hand the same day updates that artifact; no second one.
- [ ] The run shows in Quiver run state with host `scheduled` and status `succeeded`.

## Decisions
- D1 | yes_no | loopify | Register the weekly report (eng-leads) loop as drafted? | recommend: yes | reason: recipe unchanged, limits within, stop path named | score: 9.0/10 | evidence: skills/weekly-report/schedule.md | artifact: Loop: weekly report eng-leads 2026-11-30
