---
name: leadership-report
description: "When the person wants the monthly or quarterly business-impact report for leadership: results against the plan, pipeline and revenue influence, what shipped and what was learned, risks and asks. Also use when they say 'monthly report for the CEO', 'quarterly business review', 'board update on marketing', 'leadership report', 'report to the founders', or, casually, 'what do I tell the exec team about last month'. For the weekly scorecard, see weekly-report. For a short update or one-pager, see exec-update."
metadata:
  artemis-inputs: "period (a calendar month or quarter), reader and recipients, audience (optional)"
  artemis-reads: "hypotheses, learnings, voice"
  artemis-pulls: "artifacts, metrics, decisions, campaigns, performance"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "analytics, crm, search-console (optional), ai-visibility (optional), email (optional)"
  artemis-output-type: "leadership-report"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Leadership report

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

The leadership report is for a reader who runs the business, not the channels. It shows the plan's results, what marketing did to the pipeline and revenue in business terms, what shipped and what was learned, and what marketing needs from them. It reuses the numbers other skills already recorded and does not re-derive them. It is sent to named people, so it ends with a decision.

## Intake

If the message is only about a send decision this skill raised, skip this intake and go to "Carrying out a yes" below.

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `activeHypotheses`, `learnings` (the dated entries inside the period) and `brandVoice`, `wordsToUse`, `wordsToAvoid`. If `learnings` is absent, say so and continue.
2. **Lists.** `list_artifacts(limit: 100)` (it cannot filter by tag), then `get_artifact` on the newest artifact titled `Strategy: ...`, the weekly reports titled `Weekly report: ...` that fall in the period, and the newest titled `Revenue influence: ...` and `Journey metrics: ...`; `get_metrics(source, metric, since)` for the period and the one before it; `list_decisions(since)`; `list_campaigns`; `get_performance_log`; `list_content` for what was published in the period.
3. **Adapters.** The workspace's `analytics` and `crm` adapters fill any reading the recorded metrics lack. The `search-console` and `ai-visibility` adapters are optional. The `email` adapter is optional and is used only by the send decision. If `analytics` or `crm` is missing and the recorded metrics do not cover a key result, stop at step 3 of the method with: "This step needs analytics (PostHog, GA4 or Plausible) and crm (Attio, HubSpot, Airtable, Folk or a Notion database). Connect them and run again."
4. **Memory.** `recall(query: <the task>, scope: "me")` and `recall(query: <the task>, scope: "workspace")` when the memory tools exist.
5. **Rubric.** `get_rubric(output_type: "leadership-report")`; else offer `references/leadership-report-rubric.md` (conventions, section 5).
6. **Questions.** Ask only what Quiver does not answer: the period (a calendar month or quarter), who reads it, which people receive it (names or addresses), and any ask the person wants on it. Confirm the plan in one line: "The strategy for Q4 sets three key results. Report against those?"

## Method

Load `references/method.md` for the status rule, the business-terms rules and the quarterly additions.

1. **Fix the period.** A calendar month or quarter, compared with the previous one. A quarter adds the section in `references/method.md`.
2. **Read the plan.** The latest Strategy artifact's objectives, key results, bets and kill criteria, and its start and end dates.
3. **Collect the numbers.** For each key result: the period-end reading and the previous period-end reading from `get_metrics`, filled from the `analytics` and `crm` adapters where missing and marked as read directly from the adapter. This skill does not record readings; `daily-review` does. Read the period's weekly reports for what moved. Read the `revenue-influence` and `journey-metrics` artifacts and name their periods; if one does not cover the period, say so and name the skill to run, rather than re-deriving it, in the report and in the final message: "Journey metrics covers <what it covers>, not the whole <period>. Run `artemis:journey-metrics` for <the missing months>." (`artemis:revenue-influence` the same way). Journey numbers are stage conversions, time to value and any share of sign-ups that reached a later stage: never run a funnel or divide two counts to get one. Activated accounts appears only as a count already recorded in `get_metrics` or the artifact; otherwise its cell reads "not recorded".
4. **Compute status.** Apply the pace rule in `references/method.md` to each key result: ahead, on track or behind, with the expected value shown. A key result with no target or no baseline reads "no status".
5. **Write business impact in business terms.** Accounts, pipeline and revenue first: new accounts, activated accounts, opportunities created, pipeline, won. Channel terms such as impressions and clicks appear only in a supporting line. Five headline numbers at most. The summary section is the template's table of at most five rows, one number per row (comparison and plan in that row's columns), ordered new accounts, pipeline, revenue won; key-result readings and expected values go in the status section, not the summary or any verdict line.
6. **Collect what shipped and what was learned.** Published content, launches, experiments and completed bets with links; dated `learnings` entries; decisions answered with outcomes. Each item is one line.
7. **State risks and asks.** A risk is a key result behind its pace, a coverage gap or a capacity limit, each with the number. An ask is specific: a decision, budget, hours, access or a hire, with the owner and a needed-by date the person confirms ("to confirm" otherwise). The owner is always a name: the strategy's bet owner, the report's owner, or the person running it; only the date may be "to confirm".
8. **Say what happens next.** For each bet: continue, stop (when its kill criterion was reached, with the reading) or adjust. New bets are not invented here; they come from `strategy`.
9. **Add the quarter view** when the period is a quarter.
10. **Score and decide.**

## Output

- **Deliverable.** Follows `references/leadership-report-template.md`, every section in order and within its word range. Match the specificity of `references/example-tidewater.md`, not its lengths, measures or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Leadership report: <period> <YYYY-MM-DD>", skill_used: "artemis:leadership-report", tags: ["artemis", "leadership-report", "<audience slug>"])`. A same-day rerun for the same period uses `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6. A public result always becomes a decision, whatever the score.
- **Ends with.** One `yes_no` decision: "Send the <period> leadership report to <recipients>?", with the score, the biggest reason and the evidence link (the Strategy artifact). The skill never guesses recipients. Before raising it, find each recipient's name or address in the person's own words. A group ("the exec team", "the board", "leadership") is the reader, not a recipient, and names found in Quiver are not recipients either.
  - With no recipient named, the run ends with one `answer` decision in place of the `yes_no`: "Who should receive the <period> leadership report? Give each person's name and email address." It carries the score and the artifact, and suggests nobody. The title block reads "Recipients: needed from the person", and the final message says in its own line: "Recipients: needed from you. You named no one, so nothing is addressed or ready to send." The next run takes the answer and raises the `yes_no`.
  - With the `email` adapter connected, the action is `{ "skill": "decisions", "params": { "mode": "adapter", "adapter": "email", "operation": "transactional", "payload": [ { "to": "<recipient address>", "subject": "<period> leadership report", "body_html": "<html summary with the artifact link>", "body_text": "<text summary with the artifact link>", "idempotency_key": "leadership-report:<artifact id>:<recipient n>" } ] } }`, one item per named recipient, filled in. The decision's `summary` shows that payload in full: every recipient, the subject and the whole message (conventions section 9). On a yes the `decisions` skill sends exactly those messages and completes the decision with its `artifact_url` as `result_url` and a note with the counts and each `transactional <message_id>`.
  - Without it, the action is `{ "skill": "decisions", "params": { "mode": "handoff", "text": "Share the <period> leadership report with <recipients>: <the artifact's url>", "target_url": "<the artifact's url>" } }`. The person shares it and the decision completes with the link they give back.

### Carrying out a yes

Carry out only a decision that `get_decision` shows with `status: answered`, a plain yes answer, and `skill: artemis:leadership-report`. A yes typed in chat does not answer it: when the decision is pending, say it must be answered in Quiver, send nothing and stop; when it is missing, or answered no or with changes, send nothing and stop. Never send a report twice: a decision with a `result_url` is already done. Do not write a new artifact or a new decision. With its action in `mode: "adapter"`, call the connected email adapter's `transactional` once per payload item, exactly as the decision shows, then `complete_decision(id, result_url: <the decision's artifact_url>, note: "transactional <message_id>" for each)`. With a `handoff` action, print its text and target link and wait for the link to be given back.

## Pitfalls

- Writing channel metrics where the reader wants accounts, pipeline and revenue.
- Re-deriving influence or journey numbers instead of citing the skills that computed them.
- Calling a result on track without showing the expected value.
- Asks with no owner or needed-by date.
- Inventing new bets in a report; they come from `strategy`.
- Hiding a behind-pace result in the middle of a table.
- Sending to people the person did not name, or treating "the exec team" as a recipient list.

## Related

- `artemis:strategy`: sets the objectives and key results this report uses.
- `artemis:weekly-report`: the weekly scorecard this report draws on.
- `artemis:revenue-influence`: pipeline and revenue associated with content and feedback.
- `artemis:journey-metrics`: stage conversion and time to value, used in the quarter view.
- `artemis:exec-update`: a shorter update or one-pager from the same data.
- `artemis:budget-proposal`: the case for next period's spend, from these results.
- `artemis:decisions`: carries out the send on a yes.
