---
name: decisions
description: "When the person wants to see and answer pending decisions, and have each yes carried out in the session. Takes answers in plain words. Also use when they say \"show my decisions\", \"yes to 1 and 3\", \"all as recommended\", \"no to 2\", \"approve the changelog post\", \"go with option B\" or \"what's waiting on me\". For the session overview, see brief."
metadata:
  artemis-inputs: "answers in plain words (optional), mode (optional: digest)"
  artemis-reads: "none"
  artemis-pulls: "decisions"
  artemis-writes: "decision, run-state"
  artemis-adapters: "crm (optional), tracker (optional), email (optional), social (optional), publish (optional), repo (optional), community (optional), support (optional)"
  artemis-output-type: "none"
  artemis-public: "false"
  artemis-decision: "none"
---

# Decisions

`artemis:conventions` (loaded in Intake step 1) wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill runs as the person, with their own Quiver key, so `answer_decision` is attributed to them. The rule that the agent cannot answer decisions does not apply here. It answers only the items the person answered, in their words, and carries out each yes through the skill named in that decision's `action`.

## Intake

Every run does all four steps in this order, whatever the person asked for and in every mode. That includes a message that already holds answers, a request to carry out one named decision, and the scheduled digest. Finish them before printing a list, recording an answer or carrying anything out.

1. **Load.** When the request asks for `get_skill`, call it first and keep its `run_id`. When the session has no `get_skill` tool, write in the final message "get_skill is not available in this session, so there is no run record", and go on. Then, before any other Quiver call, load `artemis:conventions` with the Skill tool and Read `references/decisions-session-template.md` (what to print) and `references/method.md` (answer grammar, answer payloads, carry-out by type). Skip only what `get_skill` already returned.
2. **Connection.** `get_context` goes out alone, before `list_decisions`, reading no fields. Stop on the conventions errors.
3. **Lists and memory.** Once `get_context` has answered, send these calls together in one message:
   - `list_decisions(status: "pending")`, always.
   - `recall(query: "answering and carrying out decisions", scope: "me")` and the same with `scope: "workspace"`, always when the memory tools exist. Apply what comes back, for example "never post on Fridays" or "send me the PR link for every publish".
   - `list_decisions(status: "answered")`, in the digest and when the person says they already answered ("I answered it in Quiver", "carry out my decisions").
   - `get_decision(id)`, when the person names a decision by id.

   When the `decisions` tools don't exist, read the `## Decisions` blocks at the end of artifacts instead: `list_artifacts(status: "review")`, then `get_artifact` for each, and parse the D-lines. Say that answers can't be recorded in Quiver without the decisions tools, and that a yes is carried out in session only after the person confirms each one.
4. **Path.** Take the first row that fits. Ask nothing before the list is shown. There is no rubric lookup or scoring: each decision carries the score its originating skill gave it.

| The run | Go to |
|---|---|
| The digest: `host: "scheduled"`, or unattended with `mode: digest` | "Scheduled digest". Skip the Method. |
| The person says they already answered | Method steps 5 to 8, for the decisions they asked for whose `status` is `answered`. The recorded answer stands: don't call `answer_decision`. One that is `done` or `failed` was already used: say so with its result or error, and do nothing. One still `pending` is not answered: show it and ask. |
| The message holds answers ("yes to 1 and 3") | Method step 1 with those answers marked, then steps 2 to 8. Step 4 waits for the person to confirm, except in an unattended run, where the answers in the request stand. |
| Anything else | Method step 1, then stop and wait for the person's answers. Their reply continues at step 2. |

## Method

1. **Show the list.** Numbered D1, D2 in the order `list_decisions` returns them, the same numbering `/artemis:brief` used in this session. Write the label itself on every line (`D1.`, `D2.`), never a plain `1.`. Each line: type, question, recommendation and reason, score, evidence link (`evidence_url`), artifact link (`artifact_url`), each copied from that decision's row. Print `none` only when the row's own field is empty (for example `score: none`); never leave a field out. For `pick_one`, list the options as a, b, c. Cap at ten; say how many more exist.
2. **Take answers in plain words.** Parse the person's reply into one answer per decision they named:
   - "yes to 1 and 3", "1 and 3 yes, 2 no" → `yes_no` answers.
   - "all as recommended" → each decision shown in this list gets its `recommend` value, including a recommended no. It never reaches past the list shown.
   - "3: b" or "go with the second subject line for 3" → a `pick_one` choice. Record the `key` of that option from its row, not the letter shown in the list.
   - "4: the problem is the CLI flag rename" → an `answer` text.
   - "yes to 2 but cut the last paragraph" → `yes_with_changes` with the note.
   - Ambiguous ("yes", with several pending; "the first one" when two lists were shown) → ask which, in one line. Never guess.
3. **Never touch an unanswered item.** A decision the person did not name stays `pending`. Silence is not a no.
4. **Read back, then record.** Print one line per answer ("D1 yes, D3 no, D4 option b"). When the answers came before the list was shown in this session, ask the person to confirm that line before recording; in an unattended run, where no person can confirm, the answers the person wrote in the request stand. Then record each with `answer_decision(id, answer)`, where `answer` is `{ "choice": "yes" }`, `{ "choice": "no" }`, `{ "choice": "pick", "text": "<option key>" }`, `{ "choice": "text", "text": "<free text>" }` or `{ "choice": "yes_with_changes", "note": "<change note>" }`. Record all answers before carrying out any.
5. **Carry out, one at a time, in list order.** Never in parallel. For each item answered in this run, or already answered in Quiver:
   - First check the tool, for a `yes_no` yes or a `pick_one` option. When the action posts, publishes, sends or writes through an outside tool (`social-publish` needs `social`; an `adapter` action needs `params.adapter`; a repo pull request or CMS entry needs `publish`), call `get_integrations(category: "<category>")`. Not configured, or no tool for it in the session: go to step 6 for this item. Don't load the skill and don't call `complete_decision`.
   - Then invoke `artemis:<action.skill>` with the Skill tool, even when its carry-out is one call you could make yourself (archiving an artifact, updating a status). Only an `action.skill` of `decisions` is carried out here.
   - Then carry it out by type:
   - `yes_no` yes: run the named skill's carry-out step with `action.params` and the decision id. That skill checks the decision is answered yes before it publishes, posts, sends, merges or contacts anyone. On success, `complete_decision(id, result_url)`. On failure, `complete_decision(id, error)` and create one `answer` decision describing the failure, with `action.skill` set to the same skill.
   - An action that would accept or apply a context proposal (`apply_context_update`, `action_proposal`), or restore an old version (`restore_context_version`), is never carried out, whatever the answer (conventions section 2): `complete_decision(id, error: "a person accepts context proposals in Quiver")` and tell the person, in the results table and the final message, to accept or reject it on the Context page in Quiver. Submitting one with `propose_context_update` is fine.
   - `yes_no` no: `complete_decision(id)` with no result.
   - `yes_no` yes whose `action.skill` is `decisions`: carry it out here per conventions section 9, "Decision actions". `handoff`: print `params.text` and `params.target_url`, wait for the person to say it's done and give the link, then `complete_decision(id, result_url)`. A handoff to accept a context proposal has no `target_url` and is completed without a link. `set_status`: `update_artifact_status(params.artifact_id, params.status)`, then complete with the artifact URL. `adapter`: check that the workspace has an adapter for `params.adapter` (`get_integrations(category: params.adapter)`) and that `params.operation` is one that category implements in docs/ADAPTERS.md; then call that one operation with `params.payload` (once per item when it is an array) exactly as the decision's summary shows it, never adding, dropping or rewriting a field. When `params.seen` is present, then call `mark_seen(params.seen.source, <the keys of the items whose call succeeded>)`. Complete with the URL the adapter returns; for an operation that returns an id and no URL (`transactional` returns `message_id`), `complete_decision(id, result_url: <the decision's artifact_url>, note: "<operation> <id>")`, or with no `result_url` when the decision has no `artifact_url`. `result_url` is only ever a URL an adapter or Quiver returned; never build or guess one. A payload that differs from the summary, an unknown operation or a missing `payload`: `complete_decision(id, error: "<what is wrong>")` and call nothing. Any other mode: `complete_decision(id, error: "unknown action mode <mode>")`.
   - `pick_one`: run the originating skill (`action.skill`) with the chosen option as input. Complete with the URL of what it produced.
   - `answer`: run the originating skill with the text as input. Complete with the URL of what it produced, or with no result when the skill's next run is scheduled in the agent.
   - `yes_with_changes`: run the originating skill with the note. It redrafts and raises a new decision. Complete the original with `complete_decision(id, note: "redrafted, new decision <new id>")`.
6. **Missing adapter.** When the action needs an adapter the session doesn't have (for example `social` for a post), the answer stays recorded and the decision stays `answered`. Never complete it, with a result or with an error: a missing tool does not cancel an approval. Say in one line: "D<n> stays answered: it needs a <category> adapter. Connect one to carry it out here, or the agent's carry-out picks it up on its next run."
7. **Rate limits.** On a 429 or a documented limit, stop carrying out that connector's decisions, leave them `answered`, and report the reset time when the tool gives one. Continue with decisions that use other connectors.
8. **Report.** The final message starts with the title block, then the read-back line for the answers recorded in this run, then the results table from the template. The line is always its own line, in this form: `Recorded: D1 yes, D3 no. D2 stays pending.` It names every untouched item. When the run only carried out answers already in Quiver, the line is `Already answered: D1 yes, D2 no.` instead. The table does not replace it.

Working preferences the person states while answering ("always show me the diff before a publish") go to `remember(fact, scope: "me", source: "artemis:decisions")`.

## Scheduled digest

A scheduled run (`get_skill` with `host: "scheduled"`, see `schedule.md`) or any unattended run with `mode: digest` is a digest, not a session. It answers nothing and carries nothing out, because no person is there to give an answer.

1. Finish the Intake first. Its step 3 reads both lists this section prints: `pending` and `answered`. Answered decisions are the ones a person said yes or no to that no carry-out has completed.
2. Build two lists in the template's list format: **Waiting on you** (pending, at most ten, then "and <n> more") and **Answered, waiting for carry-out** (at most ten, then "and <n> more"), each line with the question, the recommendation, the score and the link Quiver returned.
3. When both lists are empty, the whole output is `decisions: nothing new (threshold 1 decision waiting).`
4. Otherwise print both lists and finish with `run_finished(run_id, "done", summary)` when there is a `run_id` (conventions section 11b). The summary is an object: `headline` with the two counts, `line` with the questions from both lists (cut to 2,000 characters), and both full lists as `waiting` and `answered`, so the run record and the notification webhook carry them. End with one line: "Answer these on Quiver's Decisions page, or say \"carry out my decisions\" in a Claude conversation."

## Output

- **Deliverable.** The decision list and the results table, printed in the session, following `references/decisions-session-template.md`. Match the specificity of `references/example-brackish.md`, not its decisions or counts.
- **Becomes.** Answers recorded with `answer_decision`; completed decisions with `complete_decision(id, result_url | error)`; one `answer` decision per failed carry-out via `create_decision`. No artifact.
- **Score.** None. `artemis-output-type` is `none`.
- **Ends with.** No new decision on success. The run ends with the results table: each answered decision, what was done, the result URL or error, and anything left `answered` with the reason.

## Pitfalls

- Answering a decision the person didn't name, including through "all as recommended" reaching items not shown.
- Carrying out an action before recording the answer.
- Running carry-outs in parallel, or retrying past a rate limit.
- Publishing, archiving or saving directly instead of invoking the skill in `action.skill` first.
- Changing an `adapter` payload at carry-out: filling a blank, fixing a typo, adding a recipient. The yes covers the payload shown and nothing else.
- Completing a decision whose carry-out didn't happen because an adapter is missing.
- Treating a comment or question about a decision as an answer. A question gets an answer; the decision stays pending.

## Related

- `artemis:brief`: the overview that numbers the decisions this skill answers.
- `artemis:content-publish`, `artemis:social-publish`, `artemis:feedback-route`: the skills most `yes_no` actions name.
- `artemis:context-proposal`: carries out a yes on an agent-raised context change.
- `artemis:rubric`: when a decision asks for a rubric to be confirmed.
