---
skill: listening
cadence: daily
host: scheduled
---

# Schedule recipe: listening

Run `listening` on a schedule as a Claude scheduled task. Create the task in the Claude app (Cowork) or with `/schedule` in Claude Code, on an account where the Quiver connector (`https://www.quivergtm.dev/api/mcp`) is connected. Each run is its own session on your plan. Self-hosters can run the same skill as an [artemis-agent](https://github.com/built-for-devs/artemis-agent) job instead.

## Cadence

Daily.

## Prompt

Paste this as the task's prompt, with the values in angle brackets filled in:

```text
Run the Artemis skill listening on my Quiver workspace.

1. Call get_skill(name: "listening", host: "scheduled") on the Quiver connector. Follow the conventions and the method it returns, with these inputs: keywords, competitors and platforms: from the workspace context; threshold: the skill default.
2. This is a scheduled run and no person will answer. Never stop to ask. State each assumption in one line, continue, and list the assumptions under Open decisions.
3. Create decisions for anything that needs a person. Carry nothing out: do not publish, post, send, schedule, merge, open a pull request, spend over a cap set in onboarding, or contact anyone.
4. Use the run_id that get_skill returned for every write that takes one. Do not call run_started.
5. When the skill's silent rule applies, save nothing and end with its one "nothing new" line.
6. Finish with run_finished(run_id, status, summary), with the skill's finding record as the summary.
```

## What a run does

Saves the signals report and one reply draft per thread worth answering, each as a decision. Never posts a reply.

## Unattended rule

A scheduled run creates decisions and carries nothing out. Every public action (a post, an email, a pull request, a CRM write, a paid call over the cap) waits as a decision until a person answers it on Quiver's Decisions page or in a Claude conversation, where the `decisions` skill carries out each yes. The run never answers a decision itself.

## Limits

- At most one run per hour. Claude scheduled tasks refuse anything more frequent.
- Each MCP call finishes in under 300 seconds.
- Each tool result stays under 150,000 characters.

Reads mentions since the last seen id only. When one platform returns more than fits in a result, the skill reads that platform in its own call.
