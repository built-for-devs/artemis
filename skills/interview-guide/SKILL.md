---
name: interview-guide
description: "When the person wants a jobs-to-be-done interview script for talking to developers: questions, probes, an opening and a close, built from the audience and the active hypotheses. Also use when they say 'write an interview guide', 'what should I ask', 'script for customer calls', 'discovery call questions', 'JTBD interview', or the casual 'i have 5 calls next week, what do i ask'. For filing the transcript afterwards, see research-ingest. For a group session, see jtbd-workshop."
metadata:
  artemis-inputs: "audience, interview goal, interviewee type, length in minutes"
  artemis-reads: "positioning, audience, hypotheses, objections, switchingDynamics, voice"
  artemis-pulls: "research"
  artemis-writes: "artifact"
  artemis-adapters: "none"
  artemis-output-type: "interview-guide"
  artemis-public: "false"
  artemis-decision: "none"
---

# Interview guide

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `activeHypotheses`, `objections`, `switchingDynamics`, `customerLanguage`.
2. **Lists.** `list_research_entries` for the audience. Prior themes decide which questions are already answered and which hypotheses have no evidence.
3. **Memory.** `recall(query: "interview guide", scope: "me")` and `recall(query: "interview guide", scope: "workspace")` when the memory tools exist. Apply preferences about length and format.
4. **Rubric.** Look up the workspace rubric for `interview-guide` (conventions, section 5). When there is none, offer the shipped one in `references/interview-guide-rubric.md`.
5. **Questions.** Ask only what Quiver doesn't answer: the goal of this round (explore a job, test a hypothesis, understand a loss), who the interviewee is (current user, churned user, never tried it, evaluator), and the length. Confirm the audience from context in one line rather than asking. Unattended (conventions section 11a): do not ask. Take the goal from the request, else test the first active hypothesis; the interviewee type from the request, else current users; the length from the request, else 30 minutes. List each of these as an assumption in the first line of the final message, and not under Open decisions.

## Method

Load `references/method.md` for the four forces, the timeline structure and the question bank.

1. **Fix the goal.** One goal per guide: learn the job, test named hypotheses, or understand a switch. A guide that tries all three runs out of time on each.
2. **Choose the interviewee type.** The type sets the timeline anchor. A current user is asked about the day they chose and the day they first got value. A churned user is asked about the day they stopped. A never-tried developer is asked about the last time they solved this problem another way.
3. **Pick hypotheses to test.** From `activeHypotheses`, take at most three, preferring ones with no or contradicting evidence in the research list. When it holds fewer than three, test only those; do not make up more from other fields. Write each as a question that can come back no, in the form the method gives under Hypothesis probes.
4. **Build the timeline.** Anchor on a real, recent event, not on opinions. The method has three sets of stages: a switch, a churned user (start at the day they stopped) and a task. Use the one that fits the goal and the interviewee. Each stage gets one open question and up to three probes.
5. **Cover the four forces.** Push (what was wrong), pull (what they had seen or heard before they changed), anxiety (what they checked first), habit (what they already did). Ask the method's four probes. `switchingDynamics` fills the Listen for column; none of it goes in a question.
6. **Write neutral questions.** Past behaviour, specifics, no product names before the interviewee uses them, no yes or no questions, no "would you". Before saving, run the leading-question list and the check under it in the method on every question, the pull question first.
7. **Time the script.** Fill the template's Time plan table: minutes for every section from 2 to 7, whole numbers, and a Total row. Add the rows up before saving; the total must equal the length exactly, so change a section's minutes until it does. Mark the questions to cut first when time runs short.
8. **Add the handling notes.** Consent and recording wording, what to do when the interviewee pitches or asks for a feature, how to leave silence, and the note-taking sheet keyed to the template's sections so `research-ingest` can read the notes.
9. **Vocabulary.** Use the audience's words for the problem from `customerLanguage`. Never put `wordsToAvoid` terms in a question.

## Output

- **Deliverable.** Follows `references/interview-guide-template.md`, every section in order and within its word range: Title block, 1. Goal and hypotheses, 2. Opening and consent, 3. Context questions, 4. Timeline questions, 5. Force probes, 6. Hypothesis probes, 7. Close, Time plan, 8. Interviewer notes, and Open decisions when something other than the goal, interviewee type or length is open. Match the specificity of `references/example-pagewire.md`, not its lengths or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Interview guide: <goal> <YYYY-MM-DD>", skill_used: "artemis:interview-guide", tags: ["artemis", "interview-guide", "<audience slug>"])`. Same-day rerun of the same audience: `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6.
- **Final message.** The first line is `Assumed: goal <goal>; interviewee type <type>; length <n> minutes.` with each slot filled, whether it was given or assumed. That line settles the three. The message and the guide's Open decisions ask nothing about them, and the message ends without a question or an offer to redo the guide.
- **Ends with.** No decision. The run ends with the artifact link, the coverage line (research entries read, hypotheses chosen), and the score.

## Pitfalls

- Asking what developers would do or want. Ask what they did.
- Naming the product in the first questions, which anchors every answer.
- Testing five hypotheses in thirty minutes.
- Questions that carry the answer ("Don't you find logs painful?").
- Skipping the recent-event anchor and getting generalisations.
- No plan for the interviewee who pitches their own idea.

## Related

- `artemis:research-ingest`: file the transcript after the call.
- `artemis:jtbd-workshop`: synthesise many interviews with the team.
- `artemis:developer-survey`: test what interviews found at scale.
- `artemis:developer-evaluation`: watch developers use the product.
