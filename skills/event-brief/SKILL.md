---
name: event-brief
description: "When the person wants to decide which events, conferences, meetups or CFPs to attend, speak at or sponsor. Also use when they say 'which conferences should we go to', 'is this CFP worth submitting', 'should we sponsor this', 'event plan for this quarter', 'compare these events', or casually 'any events worth going to'. For the talk itself, see talk-and-workshop. For results after an event, see event-roi."
metadata:
  artemis-inputs: "audience, events (names, URLs or pasted organizer details), budget (optional), team members available (optional)"
  artemis-reads: "positioning, audience, competitors, proof, voice, learnings"
  artemis-pulls: "research, competitors, calendar, campaigns, artifacts"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "event-brief"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Event brief

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only: `positioningStatement`, `productCategory`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `competitiveLandscape`, `proofPoints`, `brandVoice`, `wordsToAvoid`, `learnings` when present. Proof points matter here because a talk needs a story the team can back with evidence.
2. **Lists.** `list_research_entries` filtered to the audience (look for conferences, meetups and communities the audience names), `list_competitors` and `get_competitive_intel` (where competitors speak or sponsor, as recorded), `get_content_calendar` and `list_campaigns` (launches an event date could clash with), `list_artifacts(type: "other")`, keeping those tagged `event-brief` or `event-roi` (what the team has already learned about events). Read each `event-roi` artifact that names an event in the request.
3. **Memory.** `recall(query: "events and CFPs", scope: "me")` and `recall(query: "events and CFPs", scope: "workspace")` when the memory tools exist. Apply working preferences such as "no travel in the launch week"; never treat a recalled fact as marketing truth.
4. **Rubric.** `get_rubric(output_type: "event-brief", audience: <slug>)`. When the workspace has none, follow conventions section 5 step 2: in a session offer to save the shipped one in `references/event-brief-rubric.md`; unattended, score against it and say so.
5. **Questions.** Never ask for what the request already holds, such as pasted organizer details, and never list the audience under open items or decisions: the confirmation line is the only mention. Confirm the audience from context in one line, the first line of the final message: "Audience: <slug>, from context." What is still missing (the budget, who could go, organizer details for an event) is, in an unattended run (conventions 11a), not asked and gets no decision: write it as an assumption or as "not stated", and list it under Open items with the page or number needed. With a person in the session, ask for the budget and who could go. Nothing is invented to fill any of it.

## Method

Load `references/method.md` for the mode scores and the cost-per-matching-attendee formula.

1. **Build the candidate list.** Sources, in this order: events the person names; events the audience names in research entries or quotes; events where a competitor is recorded as speaking or sponsoring in competitor intel. Do not add an event from general knowledge. An event with no evidence of audience presence goes in the skipped table as "no evidence".
2. **Write a fact sheet per event** from the organizer's own page or text the person pasted: dates, location, format, stated attendance, stated attendee mix, ticket price, CFP close date and theme, sponsor tiers with prices and what each includes, past speaker and sponsor lists. A field the organizer doesn't state is "not stated". Never fill a field from memory, and never take attendance or audience claims from anywhere except the organizer or a cited source.
3. **Score each mode separately.** Every event gets an attend row, a speak row and a sponsor row. A mode the event does not offer is written "not offered" with the reason (no CFP, no sponsor tiers). Attend, speak and sponsor are three different decisions with different criteria (method.md). For each speak row, name the `proofPoints` entry the talk would stand on; with none, write "no proof point" and set topic fit (T) to 2 or lower. Each score has its one-line basis, and each criterion is scored (A, F, C, K and so on) with its number; a score without its basis does not count.
4. **Cost.** Add the stated prices. Travel, lodging and staff days are estimates: show the basis ("two nights at the conference hotel rate stated on the organizer's page") and mark them for the person to confirm. When the person gives a day rate, convert staff days to money; when not, show days and leave dollars out. Compute cost per matching attendee only when the organizer states attendance and attendee mix.
5. **Choose one mode per event.** Recommend the highest-scoring mode at or above 3.5. When two modes tie, take the cheaper. When none reaches 3.5, the event is skipped, with the reason. Never recommend two modes for the same event without a reason that names how they reinforce each other (speaking plus a booth, for instance).
6. **Check the calendar.** Call `get_content_calendar(from, to)` with a range that runs from the earliest CFP close to the last event date: without a range it returns only the current month. Compare every event's date and CFP close (not only the recommended ones) with it and with `list_campaigns`. "No clash" is written only for a date inside the range you read; for any other, read that range first. A clash goes in the row as a flag, not a silent drop.
7. **Use what the team already learned.** If an `event-roi` artifact exists for the same event or a similar one, state its verdict and cost per matching contact beside the new score, inside the event's own row of the recommendation table, in a column "Earlier report" ("none" when there is no report). The cell gives the report's verdict in its words and its cost per matching contact. If the report says go again with a different mode, that outweighs a fresh score.
8. **Name the owner and the deadline.** Each recommended event gets a named owner from the people the person gave, and the first date that matters (CFP close, early-ticket cutoff, sponsor sign-up date). With no owner given, write "unassigned" and put it in Open decisions.

## Output

- **Deliverable.** Follows `references/event-brief-template.md`, every section in order and within its word range. Match the specificity of `references/example-wrenfield.md`, not its lengths, events or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Event brief: <audience name> <YYYY-MM-DD>", skill_used: "artemis:event-brief", tags: ["artemis", "event-brief", "<audience slug>"])`. A same-day rerun for the same audience uses `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6. Public spend is always a decision, whatever the score.
- **Ends with.** One `yes_no` decision per recommended event, phrased as the action: "Submit a talk to Dispatch Mobile 2027 before the CFP closes on 15 Jan 2027?" Skipped events get no decision, and a missing input gets none either. When no event reaches 3.5 the run ends with no decision. Every skipped event or mode is listed with the criterion it failed.

```json
{
  "type": "yes_no",
  "question": "Submit a talk to Dispatch Mobile 2027 before the CFP closes on 15 Jan 2027?",
  "summary": "Speak scores 4.0 of 5. Travel and lodging are estimated at 1,900 USD. Owner: Dana Okafor.",
  "artifact_id": "a_81f3c2",
  "evidence_url": "https://dispatchmobile.example/cfp",
  "recommend": "yes",
  "reason": "Topic matches the rollout-safety pillar and the team has a measured story to tell.",
  "score": 8,
  "action": { "skill": "event-brief", "params": { "step": "create-task", "event": "Dispatch Mobile 2027", "mode": "speak" } }
}
```

On a yes, the carry-out step runs `create_task` for the named owner with the first deadline and completes the decision with the task link. The skill never registers, pays, submits a CFP or contacts an organizer.

When `create_decision` does not exist, end the artifact with the Decisions block from conventions section 9.

End the run with the artifact link, a coverage line (events read, fields marked "not stated", whether competitor intel and earlier event reports were available), the score and the decisions.

## Pitfalls

- Organizer claims taken as facts. Attendance and "decision makers" counts come from the organizer's sales page; label them "organizer states" and compute with them only when no other source exists.
- Scoring sponsorship on reach. A tier with no attendee list, no talk slot and a logo on a banner has low deliverables however large the event is.
- One score for three modes. An event can be a poor sponsorship and a good talk.
- Cost per attendee instead of cost per matching attendee. The matching share is the number that decides.
- Speaking proposals with no evidence behind them. A CFP abstract needs a story backed by a proof point; with none, the speak score on topic fit is capped at 2.
- Counting content yield that depends on a recording the organizer hasn't said it will make.

## Related

- `artemis:talk-and-workshop`: the abstract, outline and slides once a speak decision is yes.
- `artemis:event-roi`: the cost, contacts and pipeline readout after the event.
- `artemis:sponsorships`: creators and newsletters, which event-brief does not cover.
- `artemis:content-strategy`: where event-sourced content fits the calendar.
