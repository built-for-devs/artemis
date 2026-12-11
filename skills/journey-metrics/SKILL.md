---
name: journey-metrics
description: "When the person wants stage conversion, time in each stage and time to value measured across the developer journey (Discovery, First Impression, Onboarding Setup, First Value, Adoption, Expansion, Advocacy). Also use when they say 'journey metrics', 'funnel by stage', 'where do developers drop off', 'time to first value', 'activation rate', or, casually, 'how long does it take people to get value'. For defining the events, see tracking-plan. For walking the product as a new developer, see journey-audit. For stage totals on Quiver's Scorecard page, see scorecard-snapshot."
metadata:
  artemis-inputs: "audience, period (default the 28 days ending one conversion window before the run date), conversion window in days (default 28), unit (user or account)"
  artemis-reads: "audience, hypotheses"
  artemis-pulls: "artifacts, metrics"
  artemis-writes: "artifact, metric-snapshot"
  artemis-adapters: "analytics"
  artemis-output-type: "journey-metrics"
  artemis-public: "false"
  artemis-decision: "none"
---

# Journey metrics

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill measures the seven developer journey stages from product and site events: how many reach the next stage, how long each step takes and how long it takes to reach first value. It reports numbers and where the journey loses people. It does not explain why; that is research and `journey-audit`.

**This skill or `scorecard-snapshot`?** Use this one for conversion between stages, time in each stage and where developers drop off. It follows signup cohorts through a conversion window and saves a report. Use `artemis:scorecard-snapshot` to fill Quiver's Scorecard page: how many developers were at each stage in a calendar week, month or quarter, next to revenue, product and DevRel numbers. It uses the stages and milestone events defined here. The counts differ, because a cohort is not a calendar period.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: the audience entry (`audiences.<slug>`, else `icpDefinition`) and `activeHypotheses`.
2. **Lists.** `list_artifacts`, then `get_artifact` on the newest one whose title starts "Tracking plan" (tag `tracking-plan`) and on any `journey-audit` artifact for the milestone events and the audit's stage notes; `get_metrics(source: "analytics", metric, since)` for earlier journey readings.
3. **Adapter.** The workspace's `analytics` adapter: query events, funnel, page results by UTM. If it is not connected, stop at step 2 of the method with: "This step needs analytics (PostHog, GA4 or Plausible). Connect one and run again." Never estimate a conversion.
4. **Memory.** `recall(query: <the task>, scope: "me")` and `recall(query: <the task>, scope: "workspace")` when the memory tools exist.
5. **Rubric.** `get_rubric(output_type: "journey-metrics")`; else offer `references/journey-metrics-rubric.md` (conventions, section 5).
6. **Questions.** Ask only what the tracking plan and Quiver do not answer: the event for any stage with none, the unit (user or account), and the conversion window. Confirm what exists in one line: "The tracking plan maps First Value to `first_trace_viewed`. Use that?"

## Method

Load `references/method.md` for the milestone candidates, the cohort rules and the formulas.

1. **Map stages to events.** One milestone event per stage, from the tracking plan. The plan wins; where it has none, propose a candidate from `references/method.md` and ask. A stage with no event is shown as "no event" and is never interpolated or estimated from another stage, even when the person asks: say in one line that the stage has no event and write no figure, bound or range for it. Check each event exists in analytics by querying its count for the period (`query_events`); when the tool answers `query_events` with no rows for an event that `funnel` returns users for, trust the funnel's `users` per step and note it in data gaps. An event with zero count is reported as such.
2. **Fix the unit and the cohorts.** Unit is the account when the product is used by teams, the user otherwise. Cohorts are the signup weeks inside the period. A cohort is included only when every member has had the full conversion window to progress; younger cohorts are left out and listed.
3. **Compute stage conversion.** When the request names a product, take it as the workspace's own product and state that as an assumption; do not stop to ask about it. Call `funnel` once per included signup-week cohort (`from` the week's first day, `to` its last) and once per cohort of the prior period, with every mapped stage event as `steps` and `window_days` = W, and add the counts across the included cohorts of each period. List the excluded cohorts with the reason. Entered is a step's `users`, reached is the next step's `users`. Do not mix counts from different calls in one row. For each stage: the number that reached its milestone in the included cohorts, the number that reached the next milestone within the window, the share, and the prior period's share for the same definition. Show the change in percentage points.
4. **Compute time in stage.** Median and 75th percentile of days from reaching a stage to reaching the next, over those who did. Compute time to value as median and 75th percentile of days from the First Impression milestone to the First Value milestone. When the tool returns per-person dates, use them. When it returns only counts, measure with funnel windows instead: call `funnel` for the same steps with `window_days` 1, 7 and 28. For a stage pair, the median is the smallest window in which at least half of those who reached the next stage within 28 days had reached it; the 75th percentile is the smallest window at which three quarters had. Use the same full step list in every call, so the counts agree. Write it as "within 1 day", "within 7 days" or "within 28 days", with n = the number who reached it in 28 days. When the counts are the same in all three windows, everyone who reached it did so inside the smallest window: report "within 1 day" for the median and the 75th percentile and add "the 7 and 28 day windows returned the same count" to data gaps. Never write "not measured" while a funnel call returned counts, and repeat the figures in the final message as the artifact has them, without disclaiming them.
5. **Mark small samples.** Any row (conversion, time in stage or time to value) (the row's n is the count that entered the stage, the count that reached it for a time row, or the group's entered count in a source split) with fewer than 30 in its entered or n column shows its numbers and the label "n under 30, not compared" in its own cell (the time rows too: an entered count of 17 reads "17, n under 30, not compared"). Such a row shows "-" in its prior-period and change cells, is never compared in the text and is never picked as the largest drop; a row with no event shows "no event" and the same label when n is 0. The threshold is a default; the person may change it, and the change is recorded in the title block.
6. **Find where the journey leaks.** The stage with the largest drop in conversion points against the prior period, among rows with n of 30 or more. If no stage's conversion fell, say so, name the stage with the smallest gain, and split that one. Split that stage's conversion by acquisition source and by audience where the properties exist, using `query_events` with `breakdown` (event: the stage's entry event, for both periods); when that event returns no rows, split the First Impression event the same way and say so. Show each group's entered count and its share of the cohort now and before; a group under 30 reads "<count>, n under 30, not compared" in its count cell, still shows its share now, shows "-" for the prior share and has no sentence comparing it with its earlier count or with another group. Report whether the mix of the cohort changed, naming only groups of 30 or more in that sentence. Report facts; do not assign a cause. Link any `activeHypotheses` entry that concerns that stage.
7. **Record the readings.** Call `record_metrics(rows)` before you save the artifact, with one row per stage conversion that has a reading and one per time-to-value reading (slugs in `references/method.md`), `source: "analytics"`. Skip only the rows with no reading.
8. **List the gaps.** Stages with no event, events with zero count, small cohorts, identity problems that double count (for example visits counted before signup).
9. **Score.**

## Output

- **Deliverable.** Follows `references/journey-metrics-template.md`, every section in order and within its word range. Match the specificity of `references/example-plumbline.md`, not its lengths, events or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Journey metrics: <audience> <YYYY-MM-DD>", skill_used: "artemis:journey-metrics", tags: ["artemis", "journey-metrics", "<audience slug>"])`. A same-day rerun uses `update_artifact`. Readings also go to `record_metrics`.
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** No decision. If the redraft still scores below the low line, one `answer` decision with the score and the biggest reason, per conventions section 6. The run ends with the artifact link, the coverage line and the score.

## Pitfalls

- Counting people who have not had the full window as non-converters.
- Interpolating a stage that has no event.
- Reporting medians from fewer than 30 people as if they could be compared.
- Mixing users and accounts across stages.
- Explaining a drop with a cause the data does not show.
- Comparing periods with different event definitions.

## Related

- `artemis:tracking-plan`: defines the events this skill needs.
- `artemis:journey-audit`: walks the product as a new developer and times each stage.
- `artemis:onboarding-cro` and `artemis:signup-cro`: act on a leak at Onboarding Setup or First Impression.
- `artemis:scorecard-snapshot`: saves the stage totals of a week, month or quarter for Quiver's Scorecard page.
- `artemis:weekly-report`: reads the readings this skill records.
- `artemis:leadership-report`: reports journey results in business terms.
