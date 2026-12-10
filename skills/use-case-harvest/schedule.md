---
skill: use-case-harvest
cadence: weekly
day: monday
host: scheduled
---

# Schedule recipe: use-case-harvest

Run `use-case-harvest` on a schedule as a Claude scheduled task, to catch new customer stories, new repositories that depend on a competitor SDK, price changes and new launches. Create the task in the Claude app (Cowork) or with `/schedule` in Claude Code, on an account where the Quiver connector (`https://www.quivergtm.dev/api/mcp`) is connected. Each run is its own session on your plan. Self-hosters can run the same skill as an [artemis-agent](https://github.com/built-for-devs/artemis-agent) job instead.

Run the first harvest by hand in a session, so the person confirms the job sentence, the competitors and the sources. The schedule reruns its saved queries.

## Cadence

Weekly. Most weeks add nothing and the run prints one line. A team that wants fewer runs pauses the task between quarters.

## Prompt

Paste this as the task's prompt, with the values in angle brackets filled in:

```text
Run the Artemis skill use-case-harvest on my Quiver workspace.

1. Call get_skill(name: "use-case-harvest", host: "scheduled") on the Quiver connector. Follow the conventions and the method it returns, with these inputs: category: <the category of the last harvest>; competitors: all in Quiver; rerun: yes, using the saved queries of the last harvest.
2. This is a scheduled run and no person will answer. Don't ask and don't wait. State each assumption in one line in the run summary, and under Open decisions when the deliverable has that section. Create no decision for an assumption. Finish every step that needs no approval.
3. Create the decisions the skill and the conventions call for. Carry nothing out: do not publish, post, send, schedule, merge, open a pull request, spend over a cap set in onboarding, or contact anyone. Do not start use-case-builds.
4. get_skill opens the run. Do not call run_started. Use the run_id it returned for every write that takes one.
5. When the skill's silent rule applies, save nothing and end with its one "nothing new" line.
6. Finish with run_finished(run_id, status, summary), even when the run failed or was silent. status is "done" or "failed". summary is always an object: the skill's finding record, or { headline, line, produced } when the skill has none. State the assumptions in its line as well as in an assumptions list. If get_skill returned no run_id, skip run records.
```

## What a run does

Reruns the saved queries and re-reads listing pages, pricing pages and package stats. Matches what it finds to known rows by their stable keys, so only real changes count: new rows, new sources on known rows, price changes and newly available sources. When something changed, it saves a new dated harvest (or updates the same day's) with a What changed section and one changes research entry, and raises the builds decision only when a new pattern appears. When nothing changed, it saves nothing and prints one line.

## Before you rely on it

Run the prompt once by hand, then once more. The second run should update what the first saved or end with the "nothing new" line, never save a duplicate (conventions section 11c). To stop the schedule, pause or delete the scheduled task.

## Unattended rule

A scheduled run creates the decisions the skill declares, states its assumptions in the run summary and carries nothing out. Every public action (a post, an email, a pull request, a CRM write, a paid call over the cap) waits as a decision until a person answers it on Quiver's Decisions page or in a Claude conversation, where the `decisions` skill carries out each yes. The run never answers a decision itself.

## Limits

- At most one run per hour. Claude scheduled tasks refuse anything more frequent.
- Each MCP call finishes in under 300 seconds.
- Each tool result stays under 150,000 characters.

Reads one source per call, and one competitor's stories per call.
