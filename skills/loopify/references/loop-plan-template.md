# Loop plan template

The skeleton every loop plan fills. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The patterns are in `../SKILL.md`.

## Title block

- **Purpose:** a reader sees in one glance what runs, how often and where.
- **Length:** 15 to 35 words.
- **Structure:** `# Loop: <task>`, then one line: pattern (A cron, B dynamic, C until-condition, D Claude scheduled task, E artemis-agent job), cadence, date, Quiver artifact link.
- **Voice notes:** no adjectives.

## 1. The task

- **Purpose:** the person confirms the loop does the right thing each time it runs.
- **Length:** 40 to 100 words.
- **Structure:** a table answering Step 0:

  | Question | Answer |
  |---|---|
  | What each run does | |
  | How often | |
  | When it stops | |
  | Where output goes | |
  | What happens if it runs twice | |

- **Voice notes:** answers the person gave are marked as theirs; assumptions are marked "assumed".

## 2. Pattern

- **Purpose:** the person sees why this pattern and not the others.
- **Length:** 40 to 120 words.
- **Structure:** the pattern picked, two or three reasons, and one line per pattern not picked saying why.
- **Voice notes:** an Artemis skill body defaults to Pattern D or E; a reason is needed to pick A to C for one.

## 3. Loop body

- **Purpose:** the exact text or code that runs, ready to paste.
- **Length:** 40 to 300 words.
- **Structure:** the prompt or job file in one code fence. For Pattern D, the prompt names the skill, loads it with `get_skill(name, host: "scheduled")`, states the unattended rule and ends with `run_finished`. Below it, one line naming the idempotency check (Quiver idempotency key, run state, "query before mutate", or a marker file).
- **Voice notes:** never a body without an idempotency check for A, B, D or E.

## 4. Bail-out and stop

- **Purpose:** the person can always stop it, and it stops itself when it should.
- **Length:** 30 to 80 words.
- **Structure:** a table:

  | Bail-out | Condition | What happens |
  |---|---|---|

  then one line: how to stop it by hand (`CronDelete <id>`, delete the scheduled task, remove the job file).
- **Voice notes:** an error-based bail-out is always present.

## 5. Schedule and limits

- **Purpose:** the person registers it exactly as planned, inside the limits.
- **Length:** 30 to 100 words.
- **Structure:** the cron expression with timezone, the wake-up delay, or the cadence word (hourly, daily, weekly, weekdays, manual). Then a limits check:

  | Limit | Value | Within? |
  |---|---|---|
  | Runs | at most hourly | |
  | Each MCP call | under 300 s | |
  | Each tool result | under 150,000 characters | |

  and, when a limit is at risk, how the run splits.
- **Voice notes:** never a 300-second wake-up delay. Rate limits of any vendor the body calls are named.

## 6. First-run check

- **Purpose:** the person knows how to confirm it works before trusting it.
- **Length:** 30 to 80 words.
- **Structure:** a checklist: output landed, second run is a no-op or updates the same record, bail-out fires when triggered, the run appears in Quiver run state or the log.
- **Voice notes:** concrete places to look, not "verify it works".

## Decisions

- **Purpose:** the one approval that registers the loop.
- **Length:** one line.
- **Structure:** the Decisions line from conventions section 9: "Register the <task> loop as drafted?"
- **Voice notes:** nothing is registered before the yes.
