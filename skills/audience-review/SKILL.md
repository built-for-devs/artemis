---
name: audience-review
description: "When the person wants to check each audience on file against real user data (seniority, stack, use case, company size) and the makeup of the brand's social followers, and get revisions proposed. Also use when they say 'quarterly audience review', 'are our audiences still right', 'who actually uses us', 'check ICP against the CRM', 'audience drift', or the casual 'do we still know who our users are'. For a first definition of an audience, see audience-profile. For the jobs an audience hires the product for, see jtbd-workshop."
metadata:
  artemis-inputs: "audience (one or all), period, CRM segment or analytics property"
  artemis-reads: "positioning, audience, hypotheses, learnings"
  artemis-pulls: "research"
  artemis-writes: "artifact, research, context-proposal, decision"
  artemis-adapters: "analytics, crm, treg (optional)"
  artemis-output-type: "audience-review"
  artemis-public: "false"
  artemis-decision: "yes_no"
---

# Audience review

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, the `audiences` map (every entry when reviewing all, otherwise the named one; `icpDefinition` when there is no map), `activeHypotheses` and `learnings`.
2. **Lists.** `list_research_entries` for each audience in scope, for the qualitative side of the comparison.
3. **Memory.** `recall(query: "audience review", scope: "me")` and `recall(query: "audience review", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `audience-review` (conventions, section 5). When there is none, offer the shipped one in `references/audience-review-rubric.md`.
5. **Prior review.** `list_artifacts` for an earlier "Audience review" artifact. The new review compares against it.
6. **Adapters.** The workspace's `crm` adapter supplies who the customers and active users are (title, company size, stage, source). The `analytics` adapter supplies usage (use case events, stack signals, geography). The review needs at least one of them. When one is missing, finish and save the review anyway, even when the other can test no claim: mark each untested claim "not measurable", name what unlocks it ("This step needs crm (Attio, HubSpot, Airtable, Folk or a Notion database). Connect one and run again."), and raise no `answer` decision. The final message repeats that unlocking line with the tool names. A field no call returned is "not measured", never "0 of <n>". Only when both are missing is there nothing to review against: save nothing, and say what either one would unlock (unattended, in one `answer` decision that asks which will be connected).
7. **Questions.** Ask only what Quiver and the adapters don't answer: the period (default the last quarter, from the prior review's date), and which CRM stage counts as a real user. Confirm each audience from context in one line.

## Method

Load `references/method.md` for the comparison table, the sample rules and the proposal thresholds.

1. **State each audience as a testable profile.** From the `audiences` entry, list the claims: seniority, stack, use case, company size, buying role. Each claim is a row to test.
2. **Pull the real distribution.** From `crm`, list the users or accounts in the period with their attributes. From `analytics`, pull the usage events that mark the use case. Record sample sizes. Every count in the report, research entries included, is counted from the rows a call returned: number the rows one by one, and write the same count everywhere it appears. A claim tested on fewer than 30 records is marked `thin` and cannot support a proposal.
3. **Compare.** For each claim, put the profile value next to the observed share. A claim holds when at least 60 percent of the real records match it; between 30 and 60 it has `drifted`; below 30 it is `wrong`. Show the numbers, not the verdict alone. When no call returned the attribute, the observed share reads `not measured`, with no count: never "0 of 47 carry role".
4. **Find the unlisted.** Group records that match no audience. A group that is at least 15 percent of real users is a candidate new audience.
5. **Follower makeup.** When Treg is connected, pull follower profile data for the brand's social accounts (title, company, location, bio keywords), and compare with each audience. When Treg is not connected, say what it would add (who follows the brand, by title and company size) and continue on the CRM and analytics base path.
6. **Add the qualitative side.** From the research entries, note where interview language agrees with or contradicts the data. Data decides who; research explains why.
7. **Check against hypotheses and learnings.** Mark any `activeHypotheses` or `learnings` that the data confirms or breaks.
8. **Propose revisions.** Revise a claim only when it has drifted or is wrong on a sample of 30 or more. Call `get_context`, read the `audiences` entry, and prepare `propose_context_update` payloads with the complete entry and a rationale citing the numbers. A candidate new audience needs the same evidence plus one research entry.
9. **Research entry.** `save_research_entry` with the findings so the numbers stay available after the artifact is replaced.

## Output

- **Deliverable.** Follows `references/audience-review-template.md`, every section in order and within its word range. Match the specificity of `references/example-ferrolane.md`, not its lengths or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Audience review: <audience or all> <YYYY-MM-DD>", skill_used: "artemis:audience-review", tags: ["artemis", "audience-review", "<audience slug>"])`. Same-day rerun: `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6.
- **Unattended runs (conventions 11a).** Ask nothing. The period defaults to the quarter since the prior review, or the last quarter when there is none. The stage that counts as a real user comes from the CRM mapping, else the stage whose name means a paying customer. State both in the summary. Missing adapters follow intake step 6. Before saving anything, check whether any claim drifted or is wrong on 30 or more records, or an unlisted group passed 15 percent, or `crm` or `analytics` is missing. When none of these is true, the run is silent: print only the "nothing new" line (conventions section 7) and save no artifact and no research entry. A claim that holds on a thin sample, or a detail worth a note, does not break the silence.
- **Ends with.** One `yes_no` decision: "Propose these <n> revisions to the <audience> audience?", with the score, the biggest reason and the evidence link. A yes calls `propose_context_update`; a person approves in Quiver. In an agent run without `propose_context_update` (an agent job has it only with the propose permission), the proposed wording stays in section 6 of the artifact and a person carries the yes out in a session. The decision exists to approve revisions, so a review with none raises no decision. When every claim could be tested and nothing needs revising, the run ends with the line `audience-review: nothing new (threshold 30 records, 30 percent drift).` and no artifact. When a missing adapter left claims untested and the rest need no revision, save the review without the `score` argument, so Quiver raises no score decision either, and print the score, what was not measurable and what unlocks it.

## Pitfalls

- Using a CRM field as truth when it is filled in by hand and half empty. Report fill rates.
- Treating followers as users. Followers show reach, not use.
- Revising an audience on a thin sample.
- Folding a new group into an existing audience to keep the map small.
- Reading seniority from job titles without noting that titles differ by company size.
- Proposing an edit that repeats what context already says.

## Related

- `artemis:jtbd-workshop`: the jobs behind each audience.
- `artemis:research-ingest`: file the qualitative evidence.
- `artemis:context-health`: find stale audience facts.
- `artemis:positioning-memo`: reposition when the audience moves.
