---
name: daily-review
description: "When the person wants the day's numbers checked: every connected metric against its own usual range (the last eight weeks of that number), the plan's measures and the open tasks; reads whichever sources are connected, names the missing ones in the coverage line, and with no source connected reviews Quiver's own metric snapshot history; says what moved and what didn't, with a headline that is the count of unusual moves, proposes at most two tasks, and writes every number it reads to Quiver's metric snapshots. Also use when they say 'daily review', 'what moved since yesterday', 'anything unusual in the numbers', 'morning numbers', or the casual 'anything weird in the numbers'. For the weekly scorecard, see weekly-report. For a scored audit of every channel, see marketing-audit."
metadata:
  artemis-inputs: "date (optional, defaults to the run date)"
  artemis-reads: "voice, hypotheses"
  artemis-pulls: "metrics, artifacts, tasks, decisions, visibility-history"
  artemis-writes: "metrics, artifact, decision, task"
  artemis-adapters: "analytics (optional), search-console (optional), ai-visibility (optional), crm (optional), social (optional), email (optional), magister (optional)"
  artemis-output-type: "daily-review"
  artemis-public: "false"
  artemis-decision: "per-item yes_no"
---

# Daily review

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `wordsToAvoid` (for the rubric's sure-no line) and `activeHypotheses` (a move that bears on a hypothesis is noted against it).
2. **Lists.** First decide which sources are connected: a source is connected when the workspace's integrations config names a tool for it and that adapter is available in this session. Then fetch: `get_metrics(since: <70 days before the date>)` for every metric's history, which holds eight weekly values before the date even when the closest snapshot in a week falls a few days early. With no source connected (Method step 4), call `get_metrics()` with no `since`, so the eight weeks before each metric's own latest snapshot are covered however old that snapshot is. The latest Strategy artifact (`list_artifacts(limit: 100)`, then `get_artifact` on the newest one titled `Strategy: ...`; the list cannot filter by tag) for the plan's measures, targets and dates. `list_tasks` for open tasks. `list_decisions(status: "pending")` so a task already proposed is not proposed again. `get_visibility_history(set, runs: 1)` per set in `aiVisibility` for the latest visibility score.
3. **Run state.** Keep the `run_id` `get_skill` returned, if any. Never call `run_started` (conventions section 11b). When `get_skill` refused the run because the review already ran for this date, stop.
4. **Memory.** `recall(query: "daily review", scope: "me")` and `recall(query: "daily review", scope: "workspace")` when the memory tools exist. Apply working preferences (metrics to ignore, owners per source), never facts about the market.
5. **Rubric.** Call `get_rubric(output_type: "daily-review")` now, before reading any source (conventions, section 5). When there is none, use the shipped one in `references/daily-review-rubric.md`.
6. **Questions.** None. When no Strategy artifact exists, review the numbers without plan measures, write "no plan measures in Quiver; run `artemis:strategy`" in the plan measures section and the coverage line, and continue.

## Method

Load `references/method.md` for the metric slugs, the usual-range computation, the on-track formula and the finding schema.

1. **Read each connected source with these calls only.** Every source is optional; one that is not connected is skipped (step 3). The numbers are for the last complete day, written D below: yesterday when the review runs for today, or the `date` given when that day is over. Today is still filling up, so never query it. `D-27` is 27 days before D, which makes 28 days.

   | Source | Call | Record from it |
   |---|---|---|
   | analytics | `query_events(event: <sessions event>, from: D, to: D)` | `sessions_1d`, `sessions_1d_users` |
   | analytics | `query_events(event: <sign-up event>, from: D, to: D)` | `signups_1d`, `signups_1d_users` |
   | analytics | `query_events(event: <sessions event>, from: D-27, to: D)` | `sessions_28d`, `sessions_28d_users` |
   | analytics | `query_events(event: <sign-up event>, from: D-27, to: D)` | `signups_28d`, `signups_28d_users` |
   | analytics, when an activation event is mapped | `query_events(event: <activation event>, from: D-27, to: D)` | `activated_28d`, `activated_28d_users` |
   | analytics, per plan measure summed over a period | `query_events(event: <its event>, from: <period start>, to: D)` | `<name>_since_<period start>`, `<name>_since_<period start>_users` |
   | search-console | `get_pages(from: D-27, to: D)` | `search_clicks_28d`, `search_impressions_28d`, `average_position_28d` (worked out from the rows, `references/method.md`, "Search totals"), then `page.<path>.clicks`, `.impressions`, `.ctr` and `.position` for every row (`page.home` for the home page) |
   | ai-visibility | `get_visibility_history(set, runs: 1)`, already made in Intake; never run prompts | `visibility_score_<set>`, dated the day of that run |
   | crm, social, email | the adapter's read operations for the slugs in `references/method.md` | every number returned |

   In each `query_events` result the slug takes `total_events` and `<slug>_users` takes `total_users`. Never set `interval`: a daily or weekly series adds numbers the review does not use, because the history behind the ranges is already in `get_metrics`. With the `magister` adapter connected, visibility and keyword numbers come from Magister.
2. **Record each source before opening the next.** When one source's calls are back, call `record_metrics` with every number in the "Record from it" column, then go to the next source, so a failure in a following step still keeps them. Record numbers that held, numbers Quiver already holds for that day (the row is overwritten) and numbers on a quiet day. One row per metric: `source`, `metric`, `value`, `unit`, `period`, `captured_at` (D, `<D>T23:00:00Z`, whatever time the review runs), `run_id`. A metric is a slug: lowercase letters, digits, `_`, `.` and `-`, with any other character written as `-`. Never record a value taken from `get_metrics`.
3. **Missing sources.** A source that is not connected stops its own step and nothing else: no numbers for it, and the coverage line says "<source> not read: connect <tools>." (analytics: PostHog, GA4 or Plausible; search console: Google Search Console; CRM: Attio, HubSpot, Folk, Airtable or Notion; social: Buffer, LinkedIn, X or Typefully; email: Resend, Loops or Customer.io; `references/method.md`, "Coverage", has the rest). Every source not read is named with its tools in the coverage line the person sees, not only in the artifact. A connected source whose call fails (an auth error, a rate limit) also stops only its own step; the coverage line says "<source> not read: <error>", and `failed_step` names it ("read crm: 401"). Never fill a missing number from an older report.
4. **No source connected.** When not one source is connected, review Quiver's own metric snapshot history instead: the latest snapshot of each metric from `get_metrics()` (no `since`) is its value, shown with its own "as of <date>" in its noted line so a stale number is never read as today's, judged against the usual range from the eight weeks before that snapshot's own date, not before the review date. Nothing new is read, so `record_metrics` is not called. The coverage line says "No source connected: reviewed Quiver's metric snapshots, latest <YYYY-MM-DD>." and names each source with the tools that would connect it. Each unusual move's cause is "cause not found: no source connected". With no snapshots either, the headline is "0 unusual moves" and the coverage line says Quiver has no metric snapshots.
5. **Usual range.** Compute it for every metric before writing any headline, silent or not; a headline never comes before the ranges. For each metric, take one value per week for the eight weeks before the date being judged (D; for a visibility score the day of its latest run; in snapshot mode that metric's latest snapshot date), on that date's weekday (the snapshot closest to it within each week). The value being judged is never one of the eight: eight snapshots that include it are seven weekly values. With fewer than eight weekly values (including none) the range is written exactly "not established", in the review and in the finding, for every such metric, the `_users` and page rows included; never another wording such as "not judged". Otherwise drop the single highest and single lowest value; the usual range runs from the lowest to the highest of the middle six, and the review shows the eight values it came from for each unusual move. A rate or trend you did not compute from listed snapshots ("about 30 a week") is not written. A value outside it is an unusual move.
6. **Delta.** Each value minus the same metric's previous snapshot.
7. **Likely cause.** For each unusual move, look one level down in the same source for what changed, with one call: for sessions or sign-ups, the same `query_events` call with `breakdown` set to the referrer or UTM source property (when the day and the 28 days of one event both moved, break down the day only); for a search move, the page rows already read, then `get_queries(page: <the page that moved>, from: D-27, to: D)`; for a follower jump, the post. Record every row it returned straight away, before any other call: `<slug>.<value>` and `<slug>.<value>_users` (for example `signups_1d.github.com`), or `query.<text>.clicks`, `.impressions`, `.ctr` and `.position`. Write the cause only when a number shows it; otherwise "cause not found in <source>". Never guess.
8. **Plan measures.** Compare every measure in the Strategy artifact, one row each with its pro-rata target (formula below) and on or off track; a silent run puts these rows in `noted`. A measure whose source was not read (not connected, or failed) shows "not read: <source>" with no number from that source anywhere in the output, including the pro-rata comparison and the final message. For each other measure in the Strategy artifact, compute the pro-rata target for the date (start plus the share of the period elapsed times the distance to target). On track when the current value is at or past it.
9. **Open tasks.** List open tasks that touch a moved metric or an off-track measure, and overdue tasks. Name the owner.
10. **Headline.** "<n> unusual moves" ("1 unusual move" for one), where n counts metrics outside their usual range. Zero is a normal answer. Then one factual line naming the biggest move or, at zero, one number that held. The headline is always this count, in the artifact, the finding and the first line of the session output, with the coverage line saying which sources were read; never a prose verdict such as "I can't tell you yet" or "a quiet day", and never "0 measures read". A missing or failed source changes the coverage line, not the headline.
11. **Propose at most two tasks.** Candidates, in order: unusual moves with a found cause and a concrete action, ranked by distance outside the range relative to the range's width; then off-track measures with no open task and no pending decision. Each task is imperative, dated and owned. Zero is fine; never pad to two.
12. **Silent rule.** Zero unusual moves, no off-track measure without a task, and no task proposed: no artifact and no decision. The numbers are still recorded and the finding is still written. The session output is three parts, not the single line conventions section 7 gives other skills, in this order and nothing else: the line `daily-review: nothing new (threshold 1 unusual move).`, the coverage line, and the finding block (headline "0 unusual moves").
13. **Before you finish.** Check each: `record_metrics` was called for every source that was read; `get_rubric` was called (the score line is printed unless the run is silent); the plan measures section shows a pro-rata target per measure (or says no Strategy artifact exists); every source call in the log, the drill-downs of step 7 included, has all its numbers in a `record_metrics` call, and any that were missed are recorded now; the headline is the count; at most two tasks and one `yes_no` decision per task.
14. **Finding.** Always print it, with all seven keys, even when there is no `run_id` and even on a silent run. Build the finding record (spec "The finding"): `headline`, `line`, `noted` (each metric with value, delta and range: usual, unusual or not established, and each plan measure with its pro-rata target and on or off track), `produced`, `delivered`, `cost_usd`, `failed_step`. Print the finding as the last block. When there is a `run_id`, `run_finished(run_id, status, summary)` with the finding as the summary, whatever the host. `delivered` lists the channels the host confirms (the runner's notify step posts to the notification webhook, so there it is `["webhook"]`); otherwise it is `[]`.

## Output

- **Deliverable.** Follows `references/daily-review-template.md`: headline, unusual moves, everything else, plan measures, open tasks, proposed tasks, coverage. Match the specificity of `references/example-gatewren.md`, not its metrics or numbers.
- **Becomes.** One artifact when the silent rule does not apply: `save_artifact(type: "other", title: "Daily review: <YYYY-MM-DD>", skill_used: "artemis:daily-review", tags: ["artemis", "daily-review"])`, dated the run day (not D), or the `date` given. Same-day rerun: `update_artifact`. Every number read goes to `record_metrics`; the Analytics page draws from those rows. The finding goes to `run_finished` when there is a `run_id`.
- **Session output order.** First line: `daily-review: <headline>` (for example `daily-review: 2 unusual moves`). At zero unusual moves under the silent rule, that line is replaced by the one silent line `daily-review: nothing new (threshold 1 unusual move).` and nothing else follows except the coverage line and the finding block. Then the artifact link, the coverage line, the score, the decisions, and, always last, the finding block with all seven keys written out, the empty ones too (`references/method.md`, "The finding"). A final message without that block is unfinished, whether or not there was a `run_id`.
- **Score.** Against the rubric, routed by conventions section 6. When the workspace has no `daily-review` rubric, score against the shipped `references/daily-review-rubric.md` and say so in the score line.
- **Unattended runs (conventions 11a).** Never end on a question. A missing Strategy artifact or a missing source is a coverage line, not a question.
- **Ends with.** One `yes_no` decision per proposed task, at most two: "Create the task '<task>' for <owner>, due <date>?", with the move or measure as the reason and the metric as evidence, and the action `{ "skill": "daily-review", "params": { "carry": "create-task", "title": "<task>", "owner": "<owner>", "due": "<YYYY-MM-DD>" } }`. A yes is carried out with `create_task`, then `complete_decision(id, result_url)` with the task link, or `complete_decision(id, error)`.

## Pitfalls

- Stopping the whole review because one source is missing. Only that source's step stops; the coverage line names it.
- Showing no numbers when no source is connected. The review reads Quiver's metric snapshots and says so in the coverage line.
- Calling a move unusual because it looks big. Only a value outside its own usual range counts.
- Building the range from consecutive days, which mixes weekdays. One value per week, same weekday.
- Showing a range for a metric with fewer than eight weekly values. It is "not established", in those words, also for a page row with a single reading (never "no range yet").
- Writing a prose verdict as the headline ("a strong day", "I can't tell you yet"). The headline is a count, and it is the first line of the session output.
- Calling `run_started`. `get_skill` opens the run; the skill only finishes it, and only when it has a `run_id`.
- Proposing a third task, or a task that duplicates an open task or a pending decision.
- Guessing a cause. "Cause not found" is a valid line.
- Running the AI visibility prompts from the review. It reads the latest recorded score.
- Skipping `record_metrics` for numbers that held. Every number read is recorded.
- Reading today, a daily or weekly series, or a range outside the table in step 1. Each adds numbers nobody judges, and they still have to be recorded.

## Related

- `artemis:weekly-report`: the week's scorecard from the same snapshots.
- `artemis:strategy`: sets the measures this review compares against.
- `artemis:ai-visibility`: produces the visibility score this review reads.
- `artemis:marketing-audit`: the scored audit across channels.
- `artemis:brief`: reads the last finding at session start.
