---
name: strategy
description: "When the person wants objectives, measures and bets set for a period, shaped by the company's stage, plus the playbook of evergreen tactics beside them. Also use when they say 'marketing strategy', 'OKRs', 'what should we focus on', 'set our measures', 'plan for next quarter', 'what are we betting on', or, casually, 'we need a plan, we're a small team'. For one campaign, see marketing-plan or launch. For a new hire's first 90 days, see plan-30-60-90."
metadata:
  artemis-inputs: "objectives (optional), company stage, audience"
  artemis-reads: "positioning, audience, messaging, competitors, proof, hypotheses, learnings"
  artemis-pulls: "research, competitors, performance, campaigns"
  artemis-writes: "artifact, context-proposal, task, decision"
  artemis-adapters: "analytics (optional)"
  artemis-output-type: "strategy, strategy-playbook"
  artemis-public: "false"
  artemis-decision: "yes_no"
---

# Strategy

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

Strategy here is a short document that names the objectives, the measures that say whether they were met, the bets that will move those measures, and what the team is not doing. It is shaped by the company's stage, because each stage fails in a different way. Beside it sits the playbook: tactics that stay true across periods, by journey stage. Other skills read the strategy: `daily-review` and `weekly-report` read its measures, `leadership-report` reports against them.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `businessModel`, the audience entry, `messagingPillars`, `competitiveLandscape`, `proofPoints`, `activeHypotheses`, `learnings`. If `learnings` is absent, say so and continue.
2. **Lists.** `list_research_entries` for the last period's themes; `list_competitors`; `get_performance_log` for what past work produced; `list_campaigns` for what is running; `list_artifacts` filtered to the tag `strategy` for the previous strategy and its measures; `get_metrics` for baselines and the slugs already recorded.
3. **Adapter.** The workspace's `analytics` adapter (optional): baselines for any measure `get_metrics` does not hold. Without it, baselines come from the metrics already recorded and the performance log, and a measure with neither says "baseline to establish" in the output's coverage line.
4. **Memory.** `recall(query: <the task>, scope: "me")` and `recall(query: <the task>, scope: "workspace")` when the memory tools exist.
5. **Rubrics.** `get_rubric(output_type: "strategy")` and `get_rubric(output_type: "strategy-playbook")`; else offer `references/strategy-rubric.md` or `references/strategy-playbook-rubric.md` (conventions, section 5).
6. **Questions.** Ask only what Quiver does not answer: the company stage (pre-PMF, Series A, Series B+, enterprise), the period the strategy covers, the team's capacity in people and hours, and any objective the person has already set. Confirm everything else in one line: "Context says the audience is backend leads at Series A companies and last period's strategy set three measures. Still right?"

## Method

Load `references/method.md` for the stage failure modes, the objective format and the playbook rules.

1. **Read the state.** The previous strategy is the newest artifact tagged `strategy`, plus, when the person names a period ("last quarter's strategy"), the one that covers it. Read every one of them: a half-year strategy still running does not replace last quarter's. Write one table row for each measure in each: measure, target, reading from `get_metrics` (the slug after the comma in its source), status (met, behind or unmeasured). Summarise facts only: the previous strategy's measures against what happened, the active hypotheses, the learnings, the performance log. A previous measure whose metric slug has no reading in `get_metrics` is written "unmeasured" in its row, never "missed" and never left blank, and the final message names the unmeasured ones; check every previous measure, one by one, against `get_metrics`.
2. **Name the stage and its failure mode.** Use the table in `references/method.md`. Plan for exactly one of its four stages, given or assumed, and pick the biggest risk from that row's failure modes, in the table's words, with the evidence from step 1; at least one bet addresses it. A problem that belongs to another stage's row is listed as a fact in section 1, never named as the failure mode. If the person's stage disagrees with the evidence (for example, "Series B" with no repeatable channel), say so in one line and ask which to plan for; in an unattended run, plan for the stage the person gave.
3. **Write one to three objectives.** Each is a result for the business in the audience's terms, not an activity. Under each, two to four key results: the measure, its metric slug, the baseline, the target, the source and the owner. Targets are the person's. A number the person gives for a measure is that measure's target as given, also when it is below the latest reading or differs from an earlier strategy's target: write it in the row, marked "given by <name>", state the difference in one line, and never keep the old target or ask which was meant. When the person has none, propose one with reasoning from the metric's own history (its last eight points), labelled "proposed". A measure with no baseline reads "baseline to establish", and its target is "set after the first reading". The source is always the tool or list that holds the reading (`get_metrics`, "analytics", "search-console"); prefer measures `get_metrics` already returns. When the event isn't recorded yet, still name the tool: "analytics, event to add: `<event>`".
4. **Pick the bets.** Three to five. Each is a hypothesis: if we do X for audience Y, measure Z moves by W. It is tied to one key result, has an owner, a cost in hours or money, and a kill criterion: the reading that stops the bet. At most two bets are new; the rest continue or adjust earlier ones. Bets that cost money are marked "needs approval".
5. **Write what the team is not doing.** Every considered and rejected option with the reason (capacity, stage, no evidence). Include channels the competitors use that this team skips.
6. **Set the review rhythm.** Which skill reports which measure, and where: `daily-review` against each metric's usual range, `weekly-report` against the key results, `leadership-report` against the objectives.
7. **Write the playbook** as its own artifact, following `references/strategy-playbook-template.md` and the rules in `references/method.md`: tactics by journey stage, each with the condition for using it and the skill that does it. Evergreen means no dates, no campaign names and no numbers that belong to this period.
8. **Propose context, in this run.** The bets become hypotheses in `activeHypotheses`. Once the strategy is final (after any redraft) and before raising the decision: `get_context` again, then `propose_context_update` with `op: "add"`, only the items not already there, and a rationale that cites the research entries and metrics. Do this in every run, attended or not, and never hold it for the adopt decision: a proposal changes nothing until a person accepts it in Quiver. If the call is rejected, correct it and call again before raising the decision. Never call `apply_context_update`. Only when `propose_context_update` is not available: `save_research_entry` with the proposed wording, titled `Context proposal: <field>` (research entries have no tags), and the decision below carries it. The measures live in the strategy artifact; the artifact is where `weekly-report` finds them.
9. **Score and decide.** Then check before you finish:
   - The final message opens with the line `Using: stage <stage>, audience <slug>, period <period>.` and nothing in it is phrased as a confirmation question.
   - Stage and capacity unknown and not given: write the strategy's capacity line as `Capacity (assumed): <n> people, <h> hours a week` and the stage as `Stage (assumed): <one stage from the table>`, state both again under Assumptions in the final message, and ask for nothing else: no "Needs you" list, no question about period, owners or targets (proposed targets are labelled "proposed" in the strategy). The strategy's Open decisions section holds only the adopt decision; period, owner and targets appear as assumptions ("assumed" or "proposed"), never as items to confirm. An unattended run raises no answer decision for them.
   - Before saving, read the key result table cell by cell. Slug, baseline, target, source and owner are filled in every row. The source names a tool, never "not defined", "to be set" or another document. The target has exactly one of three forms: the person's number, marked "given by <name>"; `<number> (proposed: <basis>)`; or "set after the first reading". A target in words ("all checks pass") is a proposal too: write it as a number with `(proposed: <basis>)`. The same goes for every number in a bet's hypothesis and kill criterion and in the context proposals: `(proposed: <basis>)`, where the basis is the metric's history, a research entry or the team's hours. With no basis, write no number: "rises above the first reading", "no rise after two readings". The final message and the decision label them the same way.
   - Every `activeHypotheses` item you propose is a bet from step 4, not a measure.
   - Work out each score as `total / max * 10`, to one decimal (23/30 is 7.7, never 8). The decision's `score` is the lower one with its decimal, the same figure the final message shows. On a tie, the weaker artifact is the one with the bigger gap. The `reason` begins "Weaker: <strategy or playbook>," then its biggest gap.
   - Exactly one decision exists, the `yes_no` below, and it is raised on every run, also when context is thin (no product description, no research, no recorded metrics) or the drafts score low. These gaps are never a required input here: name them in section 1 and the coverage line, and when one makes adopting unwise, set `recommend: "no"` with the gap in the `reason`. Never raise an `answer` decision and never hold the `yes_no` back.

## Output

- **Deliverables.** Two artifacts, each with its own template, every section in order and within its word range: the strategy follows `references/strategy-template.md` and the playbook follows `references/strategy-playbook-template.md`. Match the specificity of `references/example-fieldnote.md` (strategy) and `references/example-fieldnote-playbook.md` (playbook), not their lengths, measures or numbers.
- **Becomes.** Two artifacts, each with its own output type so Quiver checks it against its own template: `save_artifact(type: "other", title: "Strategy: <subject> <YYYY-MM-DD>", output_type: "strategy", skill_used: "artemis:strategy", tags: ["artemis", "strategy", "<audience slug>"])` and `save_artifact(type: "other", title: "Playbook: <subject> <YYYY-MM-DD>", output_type: "strategy-playbook", skill_used: "artemis:strategy", tags: ["artemis", "playbook", "<audience slug>"])`. A same-day rerun uses `update_artifact` on each, for the strategy with `output_type: "strategy"` and for the playbook with `output_type: "strategy-playbook"`. A context proposal as in method step 8.
- **Score.** The strategy against the `strategy` rubric and the playbook against the `strategy-playbook` rubric, each routed by conventions section 6. An artifact below its `low` line, the strategy or the playbook alone, is redrafted once against its lowest dimensions and rescored; the other is left as it is. After that the conventions section 6 score decision applies to the pair, and it is the adopt decision below.
- **Ends with.** One `yes_no` decision: "Adopt this strategy as drafted?", with the score (the lower of the strategy and playbook scores, out of 10 to one decimal, after any redraft), a reason that names the weaker artifact and its biggest gap, and the evidence link (the metric or research entry behind the main objective). Its `summary` says the bets are already proposed to context and that a person accepts them in Quiver: a yes here does not. Action: `{ "skill": "strategy", "params": { "mode": "adopt", "artifact_id": "<strategy artifact id>" } }`.

### Adopt mode

Runs only on a decision answered yes. If step 8 saved a research entry because `propose_context_update` was not available, call it now when it is. `create_task` for the first step of each bet, with the named owner and a date the person confirmed. `complete_decision(id, result_url)` with the strategy artifact URL, or `complete_decision(id, error)`.

## Pitfalls

- Objectives that are activities ("publish more").
- Targets invented to look ambitious. Use the person's, or label a proposal and show its basis.
- More than five bets for a small team.
- A strategy that ignores the stage's failure mode.
- Measures with no slug or source, which `daily-review` cannot read.
- A playbook full of this period's campaigns.
- Copying a competitor's channels without an audience reason.

## Related

- `artemis:daily-review`: reads each measure against its usual range.
- `artemis:weekly-report`: reports the key results every week.
- `artemis:leadership-report`: reports the objectives monthly and quarterly.
- `artemis:plan-30-60-90`: a new lead's plan, drawn from this strategy.
- `artemis:budget-proposal`: the case for spend, drawn from results.
- `artemis:revops`: when the measures need CRM definitions.
