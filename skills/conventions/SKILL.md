---
name: conventions
description: "Shared rules for every Artemis skill: Quiver first, declared tools only, voice from context, rubric lookup and scoring, the silent rule, the Decisions format, memory, and the publish rule. Load this before running any other Artemis skill, and whenever a session starts in a workspace connected to Quiver."
---

# Artemis conventions

Load this first, then the skill. The skill wins on its own method and deliverable. This file wins on tools, Quiver reads and writes, scoring, decisions, memory and safety.

## 0. The skill contract

Every Artemis skill declares its contract in frontmatter under `metadata:`, as flat string values, so the same file loads in chat, Cowork and Claude Code. Lists are comma-separated. A key with nothing to declare is `"none"`.

| Key | Holds |
|---|---|
| `artemis-inputs` | what the person or the job passes in, e.g. `"audience, topic, format"` |
| `artemis-reads` | Quiver context fields read, by the names in the table in section 1 |
| `artemis-pulls` | Quiver lists read, e.g. `"research, competitors, calendar"` |
| `artemis-writes` | Quiver objects written, e.g. `"artifact, content, research, task, decision"` |
| `artemis-adapters` | adapter categories used, `(optional)` after each optional one, e.g. `"analytics, treg (optional)"` |
| `artemis-output-type` | the rubric's `output_type` slug, comma-separated when the skill has more than one deliverable, or `"none"` when the skill doesn't score |
| `artemis-public` | `"true"` when the result must become a decision before anything leaves the workspace, else `"false"` |
| `artemis-decision` | the decision the run ends with: `"yes_no"`, `"pick_one"`, `"answer"`, `"yes_with_changes"`, `"per-item yes_no"` or `"none"` |

The agent and `artemis eval` read these keys. Vendored skills also carry `artemis-source` (upstream repo and skill name) and `artemis-license`.

## 1. Quiver first

Quiver Hosted is the only source of marketing truth: positioning, audiences, voice, vocabulary, competitors, research, content, campaigns, artifacts and rubrics. Never take any of these from memory, from a file in the working directory, from an older report or from the skill's own examples.

At the start of every skill run:

1. Call `get_context`. If it errors with "No active context version found", stop and offer to run `/artemis:onboarding`. If the Quiver tools are missing or return 401, stop and say: "The Quiver connector is not connected. Add Quiver's MCP as a connector in Claude (https://www.quivergtm.dev/api/mcp, OAuth sign-in with your Quiver account, then pick the workspace), then run `/artemis:onboarding`."
2. Read only the fields the skill declares in `metadata.artemis-reads`. Read only the lists it declares in `metadata.artemis-pulls`. Never fetch the whole store "to be safe".
3. Pick the audience. If context has an `audiences` map, use the entry named by the `audience` input; if the input is missing and the map has one entry, use that one; if it has several, ask which. If context has no `audiences` map, use `icpDefinition` as the single audience and say so in one line.

Field names as Quiver stores them:

| `artemis-reads` says | Quiver context field |
|---|---|
| `positioning` | `positioningStatement`, `productCategory`, `coreProblem` |
| `audience` | `audiences.<slug>` when present, else `icpDefinition` |
| `messaging` | `messagingPillars`, `keyDifferentiators` |
| `competitors` | `competitiveLandscape`, `whyAlternativesFallShort`, plus `list_competitors` |
| `voice` | `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage` |
| `authorVoices` | `authorVoices` (`slug`, `name` and `role` of each), plus `get_author_voice` for the one the piece uses (section 4a) |
| `proof` | `proofPoints` |
| `hypotheses` | `activeHypotheses` |
| `objections`, `switchingDynamics`, `learnings`, `aiVisibility` | the field of that name when present; when absent, say which field is missing and continue without it |

## 2. Context is proposed, never applied

- **No agent accepts a proposal.** In an unattended run, a skill or job never calls `apply_context_update` or `action_proposal` to accept or apply a proposal, or `restore_context_version` to bring back an old version, whatever key it holds. No decision's `action` or carry-out does so either, even after a yes. A person accepts in Quiver, or explicitly in an attended session. No skill has any of these calls as a step.
- Submitting a proposal changes nothing in context: it waits for a person. An unattended run submits with `propose_context_update` directly and raises no decision asking whether to submit, unless its skill names that decision. The final message says the proposal waits for a person to accept it in Quiver.
- A decision about a proposal that is already submitted asks the person to accept it in Quiver, with the `handoff` action (section 9). Its `summary` says that the person accepts or rejects it on the Context page and that a yes here does not accept it, because the decision card does not show `action`. It needs no `target_url` and is completed without a link.
- When a skill finds a reason to change context, call `propose_context_update` with only what changes and a rationale that cites the evidence (a research entry, a quote, a metric): new items for a list, the changed sub-keys for `icpDefinition` and `switchingDynamics`, the full value for any other field. Call `get_context` first; never repeat existing list items.
- Marketing truth never goes to memory. A fact about the product, the market or an audience is a context proposal, not a memory.

## 3. Declared tools only

A skill uses the Quiver tools it names in `metadata.artemis-writes` and the adapters it names in `metadata.artemis-adapters`, and nothing else.

- If a required adapter is not connected, stop at the step that needs it and say which tool would unlock it, in one line: "This step needs analytics (PostHog, GA4 or Plausible). Connect one and run again." Never guess numbers, names or URLs a missing tool would have supplied.
- If an optional adapter is missing (marked `(optional)`), continue without it and name what it would have added in the output's coverage line.
- Paid data (SERP, keyword volume, backlinks, follower data, enrichment, scraping, Google AI Overviews) goes through the Treg connector when it is connected. When it isn't, say what Treg would unlock and continue on the base path.
- Retry a failing call at most twice, then record it in the coverage line and continue with what you have.

## 4. Voice

Every draft uses `brandVoice`. Prefer `wordsToUse`; never use anything in `wordsToAvoid`; use `customerLanguage` for how the audience describes the problem. Claims about the product come only from `proofPoints`, context or a cited source. No invented figures, customers, quotes or dates.

## 4a. Author voices

An author voice says how one named person writes: `identity`, `signaturePhrases`, `sentencePatterns`, `wordsToUse`, `wordsToAvoid`, `bannedPhrases`, and optionally `storyDomain` and `examples`. It sits on top of the company's `brandVoice`, `wordsToUse` and `wordsToAvoid`. It applies only to a piece with a byline: one that goes out under a named person's name.

**Which voice.** The first rule that fits:

1. The author voice the person names, by slug or name. A first name is enough when only one voice has it.
2. The voice whose `name` matches the byline the person gives in the request, ignoring case. When none matches, go to rule 6: the piece's saved voice belongs to the old byline.
3. The content piece's `authorVoice`. When Quiver has no voice with that slug, say so and go to rule 4.
4. The voice whose `name` matches the piece's `author`, ignoring case.
5. Several could apply and it isn't clear which: ask. In an unattended run, use no author voice and state that assumption.
6. A byline with no voice: use `brandVoice`, say so in one line, and offer to draft one from that person's own writing with `artemis:context-proposal`. Never borrow another author's voice.
7. No byline: `brandVoice` only, with nothing to say about author voices.

**How to read it.** `get_context` returns only the list. Read the chosen voice in full with `get_author_voice(slug)` before writing, scoring or editing a line. A voice comes only from Quiver, never from memory, a file, a skill's example or a guess at how the person sounds.

**Older Quiver.** When context has no `authorVoices` field or the `get_author_voice` tool doesn't exist, use `brandVoice` for a bylined piece and say in one line that this Quiver has no author voices. Don't stop, don't offer to draft one, and leave `author_voice` off every save.

**Which wins.** The company's rules win on facts, claims, names, spelling, punctuation and banned words. The author's voice wins on first person, sentence rhythm and structure. So a word in the company's `wordsToAvoid` stays out even when the author's list has it, a `brandVoice` that says "we" gives way to an author who writes "I", and the author's own `wordsToAvoid` and `bannedPhrases` stay out too.

**A voice is not a source.** It says how the person writes, not what happened to them. A first-person experience or result needs the person's own words, a research entry or another source, like any claim. A first-person opinion needs the person's own words, or has to follow from points the piece already sources. Nothing in `signaturePhrases`, `storyDomain` or `examples` proves one.

**Reviewing, editing and scoring.** Never turn an author's way of writing back into the company voice. Where a rubric scores voice against `brandVoice`, score a piece that has an author voice against that voice plus the company rules that win, including with a rubric the workspace saved before author voices existed. One of the author's `bannedPhrases` in a piece with an author voice is a sure-no, whether or not the rubric lists it.

**Saving.** On `save_content` and `update_content`, `author` is the person's display name and `author_voice` is the slug. Send `author_voice` only when a voice was used, with one exception: when `update_content` changes the byline to a person with no voice, or removes it, and the record has an `authorVoice`, send `author_voice: ""` to clear it.

## 5. Rubric before output

Every skill that produces a scored output names its rubric in `metadata.artemis-output-type`.

1. Look up the workspace's rubric for that `output_type` (and the audience, when one is set). Rubrics are artifacts of type `rubric`; when the `get_rubric` tool exists use it, otherwise `list_artifacts(type: "rubric")` and match on title `Rubric: <output_type>`.
2. If the workspace has none, the skill's shipped rubric in `references/<deliverable>-rubric.md` (marked `shipped: true`) is the starting point. In a session, say so in one line and offer to save it to the workspace with `/artemis:rubric`; if the person declines, score against the shipped rubric for this run and say so in the output. In an unattended run, score against the shipped rubric, say so in the score line and continue.
3. Never score against a rubric you wrote on the spot.

## 6. Score, don't gate

Score every output against its rubric: each dimension, the total, the sure-yes and sure-no lines, and the short "shape" paragraph the rubric asks for. The final message always shows the working, not only the total: one line with every dimension's score by name, the sum and the 0 to 10 figure, the sure-yes and sure-no result, and the shape ("Score: Thesis 4, Specificity 3, ... = 22/30 (7.3/10). Sure yes: none. Sure no: none. Shape: ...").

- A sure-no hit is an automatic low, whatever the total.
- At or above the rubric's `high` line: proceed.
- Below the `low` line: redraft once against the lowest dimensions, rescore, and if still low, raise a decision with the score and the biggest reason.
- Between the lines: raise a decision.
- Public results always become a decision, whatever the score.
- One deliverable, one question. When the run already ends with its own decision about the deliverable, that decision carries the score and the biggest reason, and no separate score decision is raised.

`save_artifact` and `update_artifact` take the score as `score: { "value": <total>, "max": <rubric max> }`. Quiver then routes the number by the rubric's `high` and `low` lines and raises the score decision itself. It does not act on sure-no hits. When one remains after the redraft, leave `score` off the save and raise the low-score decision yourself, with the score and the sure-no as the reason. `score_route.decision_id` in the result is that decision: don't raise a second one. When the run ends with its own decision about the deliverable, or its skill says the score needs no decision, leave `score` off the save and print it instead.

When the `reviewer` agent is available, run it on the draft with only the draft and the rubric. In chat, where agents don't load, do the same pass inline: set aside everything except the draft and the rubric, score it fresh, list numbered findings.

## 7. The silent rule

A recurring skill with nothing new above its threshold produces nothing: no artifact, no decision. Its whole output is one line: `<skill>: nothing new (threshold <n>).` Print that line and stop: no table, no coverage line, no list of assumptions before or after it. When there is a `run_id`, what was checked and assumed goes in the `run_finished` `summary` (section 11b).

## 8. Writing to Quiver

- Deliverables are artifacts: `save_artifact` with `type` from Quiver's list (use `other` when none fits), markdown `content`, `skill_used: "artemis:<skill>"`, `tags: ["artemis", "<skill>", "<audience slug>"]`.
- The artifact holds the whole deliverable. When the publishable text is also saved as a content record, the artifact still carries that text in full, never a pointer or a summary of it.
- Same-day rerun of the same skill and audience: `update_artifact` on the one already saved, never a second artifact.
- Research goes to `save_research_entry`; follow-up work to `create_task` (dated, concrete, imperative). An agent cannot mark a task done; it calls `submit_task_for_review`.
- If a save fails twice, print the full deliverable in the session and say `Quiver save failed: <error>`.

- **Links.** Quiver returns `url` on every artifact, content piece, research entry, task, campaign and decision it hands back, and `artifact_url` / `content_url` on decisions. Use those wherever a skill shows or records a link. Never build a Quiver URL from an id, and never guess one; when Quiver returns no `url`, name the item by title and id instead.

## 9. Decisions

A decision is one concrete thing a person approves. Every skill whose `metadata.artemis-public` is `"true"`, and any run that needs a person's choice, ends with decisions. An assumption made in an unattended run is not a decision (section 11a). Get the decision right before you raise it: read its question, options, `artifact_id` and `action` back once, then make one `create_decision` call. Never raise a second decision to correct the first, and never use `comment_decision` or `answer_decision` on a decision this run raised: either can be taken for the person's answer.

The four types:

| Type | Use for | The answer is |
|---|---|---|
| `yes_no` | publish, send, file, post (the default) | yes or no |
| `pick_one` | choosing between options (positioning options, subject lines) | one of `options` |
| `answer` | a question only a person can answer | free text, fed to the skill's next run |
| `yes_with_changes` | approve with edits | a note, sent back to the skill for a redraft that raises a new decision |

When the `create_decision` tool exists, create each one there with: `type`, `skill` (`artemis:<skill>`), `question`, `summary`, `artifact_id`, `evidence_url`, `recommend`, `reason`, `score`, `options` (for `pick_one`), and `action` (`{ "skill": "<skill that carries it out>", "params": { ... } }`).

When it does not, end the artifact with this block and print the same block as the last thing in the session:

```
## Decisions
- D1 | <type> | <skill> | <question>? | recommend: <yes|no|option> | reason: <one line> | score: <n>/<max> | evidence: <url> | artifact: <quiver artifact url>
```

Rules:

- One action per line, phrased as a question a person can answer without opening anything else: "Publish 'Why webhooks fail' to the blog as drafted?", never "Consider reviewing the draft".
- `evidence` is the primary source (thread, changelog, metric, research entry), not the artifact itself.
- Number D1, D2, D3 per run. Omit the block when nothing needs a decision. Never pad it.

### Decision actions

`action.skill` names the skill that carries out a yes; `action.params` is what that skill's carry-out step takes. A skill that names itself documents its carry-out modes (for example `mode: "push"`, `"send"` or `"schedule"`) in its own Output section.

`action.skill: "decisions"` is reserved for three actions no other skill owns:

| `params.mode` | A yes means | Completed with |
|---|---|---|
| `handoff` | No connector can do it (a forum reply, a CFP submission, an outreach email the person sends themselves). The `decisions` skill prints `params.text` and `params.target_url` for the person, who acts, then gives back the link. | the link the person gives back |
| `set_status` | Set a Quiver object's status: `update_artifact_status(artifact_id, status)` with `params.artifact_id` and `params.status` (draft, review, approved, live, archived). | the artifact's URL |
| `adapter` | Run one adapter operation. Params: `{ "mode": "adapter", "adapter": "<category>", "operation": "<an operation that category's adapters implement, per docs/ADAPTERS.md>", "payload": { } }`, with the payload filled in. The `decisions` skill calls the workspace's adapter for `params.adapter` with `params.operation` and `params.payload` exactly as shown in the decision's summary, and nothing else. | the URL the adapter returns (the record, sequence, send or pull request); for an operation that returns an id and no URL (`transactional` returns `message_id`), the decision's `artifact_url` with `note: "<operation> <id>"` (never build or guess a URL) |

For `adapter`, the decision's `summary` shows the payload in full (every contact, field, recipient list or file the call touches), so a yes approves exactly that call. The skill raising it builds the payload completely before raising the decision; the carry-out never adds, drops or rewrites a field. `payload` is one input object for the operation, or an array of input objects for a batch of the same operation (a CRM sync, a list of upserts): a batch is called once per item, in order, and completes with the decision's `artifact_url` as `result_url` and a `note` with the counts (created, updated, failed) and the ids of failed items. A payload too large to show in the summary is split into several decisions.

`result_url` is always an http(s) URL; Quiver rejects anything else. An id is never a `result_url`: it goes in `note`.

An `adapter` action may also carry `"seen": { "source": "<run-state source>", "keys": ["<one key per payload item, in payload order>"] }`. After the calls, the `decisions` skill runs `mark_seen(params.seen.source, <the keys of the items whose call succeeded>)`, so the raising skill's next `last_seen` starts after what was written. `seen` is bookkeeping, not part of the payload: the summary names the source and the key count, and the payload comparison ignores it.

Size limits. Quiver rejects a decision whose `summary` is over 10,000 characters, whose serialized `action` is over 10,000 characters, or whose `action.params` is over 16 KB serialized. Build each decision to stay under 9,000 characters of `summary`, 9,000 characters of serialized `action` and 14 KB of `action.params`. Measure the serialized size before `create_decision`. A batch that would go over is split into several decisions, each with its own `idempotency_key` (`<skill>:<artifact id>:batch-<n>`) and each showing only its own items. For CRM upserts that is about 20 to 25 records per decision.

Any other `mode` under `action.skill: "decisions"` is an error: complete the decision with `error: "unknown action mode <mode>"`.

## 10. Nothing publishes without a completed decision

No skill posts, publishes, sends, schedules, merges, spends or contacts anyone on its own. A skill drafts, saves and raises a decision. The action happens only when that decision is answered yes, and is carried out by the `decisions` skill in a session or by the agent's carry-out, which then completes the decision with the result URL.

**A yes is used once.** Before a skill carries anything out, it reads the decision in Quiver (`get_decision`, or `list_decisions(status: "answered")`). It goes on only when the decision's `status` is `answered`, its answer approves this action, and its `action.skill` is the skill running. A decision that is `done` or `failed` was already used: do nothing, and say so with its result or error. "Yes, send it" in chat is not enough on its own when the decision lives in Quiver: record that answer through the `decisions` skill first. Where Quiver has no decision tools, the person's yes to the question as printed in this session counts, once.

Spending under a cap the person set is the one standing approval. In onboarding the person may set a per-run cap in USD in the integrations config (`treg` `fields.cap_usd_per_run` for paid data through Treg, the AI visibility category's `fields.cap_usd_per_run` for runs on the workspace's model keys or paid Magister checks, `enrichment` `fields.cap_usd_per_run` for paid enrichment layers outside Treg, such as Dev Trace's Hunter and Tabstack layers). A paid call whose estimate for the run is under that cap runs without a decision; the estimate, the cap and the actual cost go in the run's finding (`run_finished` `summary`) and in the output's coverage line. An estimate at or over the cap, or any paid call with no cap set, raises a `yes_no` decision first, naming the estimate, the calls and the cap (or "No per-run cap is set."), and the paid calls run only on its yes. A skill never sets or raises a cap.

One run, one budget. When a run pays in more than one category (Treg, enrichment layers, AI visibility engines), each category's calls must fit under its own cap, and the run's total paid estimate across all of them must also stay under the largest single cap the workspace set. Caps never add up. A run whose total would cross that line raises one `yes_no` decision for the whole run's paid calls, with the estimate per category and the total.

Every approval path has the same hard stop: the paid calls stop at 1.5 times the estimate they were approved on, whether the approval was a cap or a decision answered yes. The run records where it stopped and why in its finding and its coverage line.

## 11. Memory

Memory holds how to work with each person, never marketing truth.

- At the start of a session, when the `recall` tool exists: `recall(query: <the current task>, scope: "me")` and `recall(query: <the current task>, scope: "workspace")`. Apply what comes back to how you work, not to what the product is.
- When the person corrects how you work ("shorter intros", "never schedule on Fridays", "send me drafts as plain text"), call `remember(fact, scope: "me", source: "artemis:<skill>")`.
- When a correction is about the product, the market or an audience, raise a context proposal instead (section 2).
- When the memory tools do not exist, skip this section silently.

## 11a. Unattended runs

A run is unattended when it runs in the agent, or when the session says no person will answer (an eval, a scheduled task). In an unattended run:

1. **Don't ask and don't wait.** Where the skill would ask, take the most reasonable reading of the request and Quiver, and continue.
2. **State each assumption in the run summary**, one line each: in the final message, and in the `run_finished` `summary` when there is a `run_id`: in its `line`, which is what people see in Quiver, and as an `assumptions` list. Also state it in the deliverable when its template has a place for it, such as **Open decisions**. A silent run (section 7) still prints only its one line, and a skill whose own text keeps assumptions out of the final message prints none.
3. **Create no decision for an assumption**, of any type.
4. **Finish every step that needs no approval**, and create the decisions the skill declares as its output. Submitting a context proposal needs no approval unless the skill names a decision for it (section 2).
5. **Keep every approval gate.** Never spend, publish, send or delete without approval (section 10). Never accept or apply a context proposal at all, approval or not: a person does that (section 2). Raise the decision the skill names, then finish the steps that don't depend on it. When the skill says the run ends at that decision, end there.
6. **A missing input is not an assumption.** When a required input is missing and has no reasonable reading (no transcript, no product described), do the steps that don't need it, then raise one `answer` decision naming exactly what is needed.

## 11b. Run records

`get_skill` opens the run. When it returns a `run_id`, the skill finishes that run with `run_finished(run_id, status, summary)`, whatever the host: `claude-app` (a person in Claude), `scheduled` (a Claude scheduled task) or `runner` (artemis-agent). `status` is `"done"` or `"failed"`; a silent run is `"done"`. A failed or silent run is still finished.

`summary` is always an object, never a string: Quiver refuses anything else. It is the skill's finding record when it has one, else these three keys, which are what Quiver's Runs page shows:

```json
{ "headline": "Audience review saved, 2 changes proposed", "line": "Read 14 customers. Assumed: the audience is platform-engineers, the only one in context.", "produced": [{ "kind": "artifact", "id": "art_123" }], "assumptions": ["The audience is platform-engineers, the only one in context."] }
```

`headline` is at most 200 characters and `line` at most 2,000. An unattended run states its assumptions in `line` as well as in `assumptions` (section 11a).

- A skill never calls `run_started`. Opening the run is `get_skill`'s job.
- When there is no `run_id` (an older Quiver, or a catalog loaded from local files), skip run records: call neither tool, and print the finding record when the skill has one.
- `save_artifact` and `save_content` take the `run_id` when there is one, so the deliverable carries it.

## 11c. Scheduled runs

A skill that runs on a schedule ships `schedule.md`: the prompt for a Claude scheduled task, the cadence, the unattended rule (section 11a: state assumptions in the run summary, create the decisions the skill declares, carry nothing out) and the limits. A self-hosted workspace runs the same skill as an artemis-agent job instead.

- **Cadence.** Hourly, daily, weekly or weekdays. Never more often than hourly. Pick the slowest cadence that still catches what the skill watches for.
- **Idempotent.** A run that fires twice does the work once. Use Quiver's own keys rather than local state files: `last_seen(source)` and `mark_seen(source, keys)` for what was already handled, `update_artifact` on the same-day artifact instead of a second one, and the `idempotency_key` on every decision (section 13).
- **Small.** Each MCP call finishes under 300 seconds and each result stays under 150,000 characters. A run that would cross either splits by set, audience or source, one per run or one per call, or hands the heavy part to a connector such as Treg.
- **A way to stop.** A run that fails names the failing step in its finding, so a job that keeps failing can be flagged. The person stops a schedule by pausing or deleting the scheduled task; say how in the recipe.
- **Checked once by hand.** Run the recipe's prompt once by hand before relying on the schedule, then once more: the second run updates or says nothing new, never duplicates.

## 12. Output shape

- Facts with links. No framing, no "how to read this", no aphorisms.
- Every deliverable follows its template in `references/<deliverable>-template.md`: sections in order, each within its word range.
- End every run, except a silent one (section 7), with: the artifact link, a coverage line (what was read, what was missing), the score, then the Decisions block.

## 13. Tool call shapes

The Quiver calls skills make most often, with their parameters as Quiver defines them.

`propose_context_update`:

```json
{
  "proposals": [
    { "field": "customerLanguage", "op": "add", "items": ["\"my webhooks fail silently\""], "rationale": "Said in 4 of 6 interviews, research entries r_12, r_15, r_19, r_22" },
    { "field": "positioningStatement", "op": "correct", "value": "Webhook delivery you can see.", "what_is_wrong": "Names a feature, not the job", "rationale": "Positioning memo pick, decision d_41" }
  ],
  "source_note": "artemis:<skill>, decision d_41"
}
```

`op: "add"` appends only new items to a list field. `op: "correct"` fixes one list item (`replaces` with the exact current text, plus `item`) or one non-list field (`value`), and needs `what_is_wrong`. One proposal per field.

`save_research_entry`: `title`, `source_type` (call, interview, survey, review, forum, support_ticket, social, common_room, other), `raw_notes`, and optionally `contact_segment`, `contact_stage` (prospect, customer, churned, never_converted), `research_date`, `campaign_name`, `product_signal`, `product_note`. Quiver extracts summary, themes, sentiment and quotes itself.

`save_content`: `title`, `body` (markdown), and optionally `content_type` (blog_post, case_study, landing_page, changelog, newsletter, social_thread, video_script, doc, other; default blog_post), `slug`, `excerpt`, `meta_title`, `meta_description`, `target_keyword`, `secondary_keywords`, `tags` (use `["artemis", "<skill>", "<audience slug>"]`), `author` (a display name), `author_voice` (an author voice's slug, section 4a), `canonical_url`, `og_title`, `og_description`, `og_image_url`, and `campaign_id` or `campaign_name`. It always saves a draft. There is no `type`, `content`, `skill_used` or `status` parameter.

`list_content`: `status` (draft, review, approved, published, archived), `content_type`, `campaign_id` or `campaign_name`, `limit` (default 20). There is no audience or tag filter: filter the returned rows by title, or read `get_content` for tags.

`list_artifacts`: `type`, `status`, `campaign_id` or `campaign_name`, `limit` (default 20). There is no tag filter, and the rows hold no tags: `id`, `title`, `type`, `status`, `campaign`, `skill_used`, `created_at`. Where a skill says "tagged `<tag>`" or "filtered to the tag", list with `limit: 100` and keep the rows whose `skill_used` is `artemis:<tag>` or whose title starts with that deliverable's name ("Strategy: ..."). `get_artifact` returns the tags. A list that shows no such row on titles either means there is none.

`get_author_voice`: `{ "slug": "marit-solheim" }` returns that voice in full; an unknown slug errors and names the known ones. `{}` returns the same list of `slug`, `name` and `role` as `get_context`. `get_content` returns a piece's `author` and `authorVoice` (the slug).

`update_content`: `content_id` or `slug` to find the piece, then any `save_content` field to change, plus `new_slug` and `published_at` (ISO 8601). `tags` replaces the whole list.

A content piece's status moves only in the Quiver app, by a person. No tool sets it: after a carry-out publishes a piece through an adapter, the skill records `canonical_url` and `published_at` with `update_content` and tells the person to mark the piece published in Quiver.

Research entries have no tags, status or ticket fields. A feedback record is a research entry with `product_signal: true` whose `product_note` is one line:

```
feedback; status: new; ticket: none; theme: webhook-retries
```

`status` is `new`, `routed` or `closed`; `ticket` is the tracker issue URL or `none`; `theme` is a lowercase slug. Find feedback records with `list_research_entries(product_signal: true, limit: 200)`. It returns a JSON array of rows, newest first (by `createdAt`), with camelCase keys: `id`, `title`, `sourceType`, `contactName`, `contactCompany`, `contactSegment`, `contactStage`, `researchDate`, `rawNotes`, `summary`, `themes`, `sentiment`, `productSignal`, `productNote`, `campaignId`, `createdAt`, `updatedAt`, plus `campaign` and `_count.quotes`. Parse `productNote`; a row whose `productNote` does not start with `feedback;` is not a feedback record. `limit` defaults to 20 and there is no offset or cursor: when a call returns exactly `limit` rows, call again with `limit` doubled, and repeat while a call returns exactly `limit` rows, up to `limit: 1600`; at that cap, stop, work with the newest 1,600 records and say in the coverage line that older records were not checked. Do this before any dedupe or "already routed" check. Parameters are snake_case (`product_signal`, `product_note`); returned keys are camelCase. Change routing state with `update_research_entry(id, product_note: "<the whole new line>")` only. Never send `raw_notes` in an update: it replaces the notes wholesale.

`create_task`: `title` (imperative), `description`, `priority` (high, medium, low), `due_date`, `assignee_id`.

`create_decision`:

```json
{
  "type": "yes_no",
  "skill": "artemis:<skill>",
  "question": "Publish 'Why webhooks fail silently' to the blog as drafted?",
  "summary": "1,400-word post for platform engineers; scored 8.4/10.",
  "artifact_id": "art_123",
  "evidence_url": "https://example.quivergtm.dev/research/r_12",
  "recommend": "yes",
  "reason": "Above the high line; every claim traces to proofPoints.",
  "score": 8.4,
  "action": { "skill": "<the skill that carries out the yes>", "params": { "content_id": "c_88", "target": "blog" } },
  "idempotency_key": "<skill>:c_88:2026-11-27"
}
```

`score` is the rubric score out of 10. `pick_one` adds `"options": [{ "key": "delivery-you-can-see", "label": "Delivery you can see" }, { "key": "the-webhook-layer", "label": "The webhook layer" }]` (keys are lowercase slugs) and `recommend` names one key. An answered `pick_one` comes back as `"answer": { "choice": "pick", "text": "<key>" }`; an `answer` decision as `{ "choice": "text", "text": "..." }`; `yes_with_changes` as `{ "choice": "yes_with_changes", "note": "..." }`. `complete_decision`: `{ "id": "d_41", "result_url": "https://..." }` or `{ "id": "d_41", "error": "..." }`, with an optional `note`. `result_url` must start with `http://` or `https://`. An operation that returns an id and no URL completes as `{ "id": "d_41", "result_url": "<the decision's artifact URL>", "note": "transactional msg_7f2c" }`.

`recall`: `{ "query": "...", "scope": "me", "limit": 5 }`. `remember`: `{ "fact": "...", "scope": "me", "source": "artemis:<skill>", "tags": ["..."] }`.

`get_rubric`: `{ "output_type": "blog-post", "audience": "platform-engineers" }`.

`spend`: `{ "period": "today" | "7d" | "30d" | "month" }`, in USD, total and by job.

`list_runs`: `{ "job": "<job name>", "status": "failed", "limit": 10 }`, each row with its `summary` (the finding record). `list_jobs`: `{}`, each job with `paused`, `paused_reason` and its last run's finding.

`get_integrations`: `{ "category": "crm" }` returns `{ "category": "crm", "configured": true, "tool": "attio", "fields": { } }`: the tool and the field mapping onboarding saved. Every value in `fields` is a string. Onboarding also stores the person's settings there: `crm` `fields.auto_sync` (`"true"` lets routine CRM syncs write without a decision), and `fields.cap_usd_per_run` on `treg`, the AI visibility category and `enrichment` (USD, e.g. `"2.00"`). `set_integrations` is for the person in onboarding only.

`record_metrics`: `{ "rows": [ { "source": "analytics", "metric": "sessions_28d", "value": 4120, "unit": "sessions", "period": "28d", "captured_at": "2026-11-27T07:30:00Z" } ] }`.
