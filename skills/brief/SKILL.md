---
name: brief
description: "The session start: what's due, pending decisions, artifacts in review, context proposals and the last agent runs, in that order, short. Runs when a session starts in a workspace connected to Quiver, and when the person says \"brief me\", \"what's on my plate\", \"what needs me\", \"morning\", \"anything pending?\" or \"what did the agent do\". For answering the pending decisions, see decisions."
metadata:
  artemis-inputs: "none"
  artemis-reads: "none"
  artemis-pulls: "this-week, decisions, artifacts, proposals, runs"
  artemis-writes: "none"
  artemis-adapters: "none"
  artemis-output-type: "none"
  artemis-public: "false"
  artemis-decision: "none"
---

# Brief

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

The brief is the first thing a person sees in a session. It reads five lists from Quiver, prints them in a fixed order, and stops. It writes nothing, scores nothing and raises no decision. It is short: a person reads it in under a minute.

The final message is the brief and nothing else, in an unattended run too. This replaces two conventions rules for this skill: the assumption lines of section 11a and the closing coverage line, score and links of section 12. The brief assumes nothing, so there is nothing to state: a list that could not be read is said in that list's own section. When there is a `run_id`, anything else worth recording goes in the `run_finished` `summary`, never in the message.

## Intake

1. **Connection.** `get_context`. Read no fields from it; the call only proves the connection and that context exists. When it errors with "No active context version found", print one line offering `/artemis:onboarding` and stop. When the Quiver tools are missing or return 401, print the conventions line about the connector and stop.
2. **Lists**, in this order, all read-only:
   - **Due.** `get_this_week()` for the current week. Take overdue tasks, tasks due this week and content scheduled this week. When its `unavailable` field names a list, say in the Due section which list could not be read ("Tasks due this week could not be read."), also when another call filled the gap; never treat it as empty.
   - **Pending decisions.** `list_decisions(status: "pending")`. Also `list_decisions(status: "answered")` for the count waiting on the agent.
   - **In review.** `list_artifacts(status: "review")`.
   - **Context proposals.** `list_proposals(status: "pending")`.
   - **Last agent runs.** The run state: `list_jobs()` for each job, its paused state and its last run's finding record, `list_runs(status: "failed", limit: 10)` for recent failures, and `spend(period: "7d")` for the week's cost. The finding record (the `summary` each run writes with `run_finished`: `headline`, `line`, `noted`, `produced`, `failed_step`).
3. **Memory.** `recall(query: "session brief", scope: "me")` and `recall(query: "session brief", scope: "workspace")` when the memory tools exist. Apply what comes back to the brief's shape (for example "only show my tasks", "skip the runs section"), never to its facts.
4. **Rubric.** None. The brief doesn't score.
5. **Questions.** None. The brief asks nothing. It ends by naming the one command that acts on what it showed.

## Method

1. **Read all five lists before printing anything.** A list whose tool is missing gets one line ("Decisions: not available from this Quiver connector.") and the brief continues. A call that fails twice gets the same treatment, with the error named.
2. **Due.** Overdue first, then due this week, then scheduled content. Each line: title as a markdown link, owner, due date, and nothing else (no campaign, no description). Cap at three lines, overdue and scheduled counted together; past three, show three, then the line "and <n> more in Quiver". Judgment: a task with no owner is listed with "no owner", because that is the line most likely to slip.
3. **Pending decisions.** Numbered D1, D2, in the order `list_decisions` returns them (oldest first). Each line: the question, the recommendation, the score when there is one. Leave out the reason, the summary and the skill. Cap at three lines; past three, show three, then the line "and <n> more in Quiver". Then the count answered and waiting for the agent, when non-zero. The numbers here are the numbers `/artemis:decisions` uses in the same session.
4. **In review.** Title as a markdown link, type, how long in review. Cap at three, then "and <n> more in Quiver".
5. **Context proposals.** Field, a one-line summary of the change, who proposed it (skill or person). Cap at three, then "and <n> more in Quiver". Close with "Approve or reject them on the Context page in Quiver."
6. **Last agent runs.** One line per job from its last finding: job name, `headline` exactly as written (a count or a pass ratio), and `line`, whole: to its last character, a closing "Report: <url>" or "Assumed: ..." included. Failed runs first, with `failed_step`. Cap at three jobs, then "and <n> more in Quiver". Then the week's cost from `spend`. When there is no run state (no agent connected, `list_jobs` missing or returning no jobs, and no runs), print exactly "No agent runs in this workspace."; never "no failed runs" in its place. When a finding lists `noted` metrics outside their usual range, add them under the job, one per line, with value and delta.
7. **Empty sections.** Always print all five sections, in order, every run, including a session-start run where everything is empty. A section with nothing in it is its heading and one line saying "none": "Due: none.", "Pending decisions: none.", "In review: none.", "Context proposals: none.", and for runs either the last findings or "No agent runs in this workspace." The silent rule (conventions section 7) does not apply to the brief: it is not a recurring skill with a threshold, and an empty brief is still five lines a person reads.
8. **Before you print.** Check each of these. All five sections are there, in order. Every job's `headline` and `line` are copied word for word, a failed job's too, with `Failed at <failed_step>.` added after them. No section has more than three items, one line each, and every section that was cut ends with "and <n> more in Quiver"; links are markdown links on the title and ids (task, decision, content) are not printed. Count the words, link URLs left out: aim for 200, and above 250 drop the last item of the longest section and add it to that section's "and <n> more in Quiver", until it is under; never drop a section or shorten a quoted headline or line. Delete any line that is not the title line, one of the five sections or the closing line: an "Assumptions" or "Assumed" line, a coverage line, a score, an italic note, the silent-rule line.
9. **Close.** One line naming the next command: `/artemis:decisions` when anything is pending, otherwise nothing. No suggestions beyond that.

## Output

- **Deliverable.** The brief, printed in the session, following `references/brief-template.md`, every section in order and within its word range. Match the specificity of `references/example-lintwell.md`, not its counts.
- **Becomes.** Nothing. The brief writes no Quiver object.
- **Score.** None. `artemis-output-type` is `none`.
- **Shape when empty.** Five headed sections, each with one "none" line, then no closing line.
- **Last line.** The closing line from step 9, or the last section when nothing is pending. Nothing comes after it.
- **Ends with.** No decision. It ends with the closing line from step 9. Answering decisions happens in `/artemis:decisions`.

## Pitfalls

- Reordering the sections. The order is fixed: due, pending decisions, in review, context proposals, last agent runs.
- Printing `brief: nothing new (threshold 0).` or any one-line silent output. The brief always prints its five sections, each saying "none" when empty.
- Answering or acting on a decision from the brief. The brief only shows them.
- Treating an `unavailable` list from `get_this_week` as nothing due.
- Summarising the agent's findings into a verdict. Quote `headline` and `line` as the agent wrote them.
- Padding: an assumptions line, a coverage line, greetings, a summary paragraph, advice on what to do first.
- Reading context fields "to add colour". The brief reads none.

## Related

- `artemis:decisions`: answer the pending decisions shown here and carry out each yes.
- `artemis:context-proposal`: propose a context change.
- `artemis:context-health`: when the proposals list is long or contradictory.
- `artemis:onboarding`: when Quiver isn't connected or context is empty.
