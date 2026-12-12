---
name: developer-survey
description: "When the person wants to survey the developer audience: design the questions, choose the sample, write the invitation, and then synthesise the responses into research and a report. Also use when they say 'run a developer survey', 'survey our users', 'state of <our category> survey', 'send a questionnaire', 'analyse these survey results', or the casual 'can we ask 500 devs what they use for x'. For one-to-one conversations, see interview-guide. For watching developers use the product, see developer-evaluation."
metadata:
  artemis-inputs: "audience, goal, mode (design or synthesise), recipient list or channel, response data (synthesise mode)"
  artemis-reads: "positioning, audience, hypotheses, objections, voice"
  artemis-pulls: "research"
  artemis-writes: "artifact, research, task, decision"
  artemis-adapters: "email (optional)"
  artemis-output-type: "developer-survey"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Developer survey

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `activeHypotheses`, `objections`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`.
2. **Lists.** `list_research_entries` for the audience, so the survey tests what interviews found and does not ask what is known. `list_artifacts` for an earlier "Developer survey" to compare against.
3. **Memory.** `recall(query: "developer survey", scope: "me")` and `recall(query: "developer survey", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `developer-survey` (conventions, section 5). When there is none, offer the shipped one in `references/developer-survey-rubric.md`.
5. **Mode.** Design (no responses yet) or synthesise (response data supplied). An existing survey artifact with no responses means design or send, not synthesise. Response data is a CSV or text file in the working folder or text pasted in the request: run `ls` on the working folder first and read every `.csv` there; never guess file names.
6. **Questions.** Ask only what Quiver doesn't answer: the decision the survey informs, the recipient list or channel, and the tool the form lives in. Confirm the audience in one line. In an unattended run, take the audience from the request or context and write the decision the survey informs from the hypotheses and research (state it as an assumption in the artifact, and in the final message as the line "Assumed decision informed: <the decision>"); name the recipients as "the person's own list, source to confirm" and go on to the instrument. Raise an `answer` decision only for response data that is missing after `ls`.

## Method

Load `references/method.md` for question rules, sample size and the analysis rules.

**Design mode**

1. **Name the decision.** "What will we do differently depending on the answer?" If nothing, do not survey. List the three to five questions the survey answers, each tied to a hypothesis or a gap in research.
2. **Take what is known from research.** Use `customerLanguage` and prior themes to write answer options in the audience's words. Closed questions test what interviews found; open questions find what they missed.
3. **Write the instrument.** Ten questions or fewer, five minutes. One screener question that confirms the respondent is in the audience. Each question: one idea, neutral wording, answer options that are mutually exclusive and complete with `Other (please say)`, a "none of these" where it applies. Order from easy and factual to opinion; sensitive items last. Maximum two open questions.
4. **Choose the sample.** State the population, how recipients are chosen, and the number needed for the margin of error the decision tolerates (method gives the formula). Recipients are the person's own list or channel; the skill never buys or scrapes a list.
5. **Plan distribution.** Channel, send date, one reminder, close date, the response-rate guess and what happens if the rate is below it. State the bias of the channel (newsletter readers are more engaged than users in general).
6. **Draft the invitation and reminder.** In `brandVoice`, plain words: who is asking, why, length, what happens to the answers, anonymity, any incentive, the link. No words from `wordsToAvoid`.
7. **Pilot.** Two colleagues or friendly developers take it and time it; fix anything that confuses them. Record the pilot in the artifact.
8. **Raise the decision.** Sending contacts people, so the run ends in a decision (below).

**Synthesise mode**

9. **Clean.** Count rows, then count rows per subgroup (for example platform) before any other figure. Remove incompletes and respondents who fail the screener; report the counts. Never remove an answer because it is inconvenient.
10. **Report counts with the base.** For each question: n answering, the share per option, and the margin of error for the total. Subgroups under 30 are marked `thin` and not compared: show a thin subgroup's own n and counts only, put no other group's figure beside it, and write no sentence about a gap, a difference or a similarity between it and another group, which includes "only" or "all from" wording ("this answer came only from Android rows"): give a whole-sample count with no word on which group it came from. Answer options that exist on one platform (Gradle, Xcode Cloud) get the same treatment: list each with its whole-sample count and no platform.
11. **Code the open answers.** Read all, cluster by theme, count authors per theme, keep verbatim quotes with the respondent's stated role.
12. **Check hypotheses.** For each hypothesis, first compute the figure that would contradict it from the responses; list the contradicted ones first, then supported, then silent, each with its figure and n. Each row names the result that would contradict it and the figure found for that ("contradicted if most rank speed first: 12 of 84 do"). "To watch" and "not testable" are not statuses: when the columns for a hypothesis are in the data, compute it (group means or shares with n). A hypothesis about a subgroup under 30 is "silent: subgroup under 30" with no figure from any other group beside it and no sentence contrasting them.
13. **Compare.** With the previous survey when one exists, only on questions asked the same way.
14. **File.** `save_research_entry` with the themes, figures and quotes, `source_type: "survey"`, titled `Developer survey: <survey name> <YYYY-MM-DD>`. Research entries have no tags; the title prefix finds it. `create_task` for follow-ups. Context changes follow `research-ingest`'s threshold; propose via `propose_context_update` only when two independent sources support it, and the survey counts as one. Saving the artifact in this mode: the `save_artifact` or `update_artifact` call has no `score` field at all. A saved score makes Quiver open a decision, and this mode ends with none; the score is printed in the title block and the final message instead.

## Output

- **Deliverable.** Follows `references/developer-survey-template.md`, every section in order and within its word range. Match the specificity of `references/example-marlin-sdk.md`, not its lengths or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Developer survey: <goal> <YYYY-MM-DD>", skill_used: "artemis:developer-survey", tags: ["artemis", "developer-survey", "<audience slug>"])`, updated with `update_artifact` in synthesise mode, plus a research entry.
- **Score.** Against the rubric, routed by conventions section 6. Design mode scores sections 1 to 6; synthesise mode scores the whole, prints the score and leaves `score` off the save, because a saved score makes Quiver raise a decision and this mode ends with none.
- **Ends with.** Design mode always ends with one `yes_no` decision, also when the recipient list itself was not attached (its size comes from the request, and the list is an open item in the summary; no `answer` decision replaces the `yes_no`): "Send the <goal> survey to <n> recipients on <send date> as drafted?", with the score, the biggest reason and the evidence link. A yes is carried out through the workspace's `email` adapter, then completes with `complete_decision(id, result_url | error)`. When the decision names the reminder and the adapter can schedule, the reminder is scheduled in the same run, before completing; otherwise the reminder gets its own `yes_no` decision, because a yes is used once. Without the `email` adapter the run names what unlocks it (Resend, Loops or Customer.io) and hands over the invitation and reminder text, printed in full in the final message, with the recipient instructions, for the person to send. When a yes already exists and the adapter is missing, that is the whole run: read the saved survey artifact, print its invitation, send nothing, and say in the final message: "Connect Resend, Loops or Customer.io to send from here." Synthesise mode ends with no decision: score the whole deliverable against the rubric, write the score in the artifact's title block and the final message, leave `score` off the `save_artifact` call (this mode raises no decision, conventions section 6), and create no decision of any type. A results post, if wanted, goes through `content-draft`.

## Pitfalls

- Surveying without a decision to inform.
- Leading wording or answer options that overlap.
- A twenty-question form that only the most patient finish.
- Reporting percentages without the n.
- Comparing subgroups of five.
- Treating a newsletter's respondents as all developers.
- Sending without the person's yes, or buying a list.

## Related

- `artemis:interview-guide`: find the questions worth asking at scale.
- `artemis:research-ingest`: file raw responses or free text.
- `artemis:developer-evaluation`: observe behaviour, not stated opinion.
- `artemis:content-draft`: publish the results.
