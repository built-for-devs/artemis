---
name: rubric
description: "When the person wants to write, edit or save the rubric Artemis scores an output type against. Interviews the person, starts from a skill's shipped rubric when one exists, and saves the result to Quiver as the workspace's rubric. Also use when they say \"make a rubric for launch posts\", \"save the shipped rubric\", \"our scores are too generous\", \"what does a 5 look like\", \"edit the copywriting rubric\" or \"no rubric for this skill\". For first-time setup of several rubrics at once, see onboarding."
metadata:
  artemis-inputs: "output type, audience (optional), examples the person gives (optional)"
  artemis-reads: "positioning, audience, voice"
  artemis-pulls: "rubrics, artifacts"
  artemis-writes: "artifact, decision"
  artemis-adapters: "none"
  artemis-output-type: "rubric"
  artemis-public: "false"
  artemis-decision: "yes_no"
---

# Rubric

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

A rubric says what a 0, 2, 4 and 5 look like on each dimension of one output type, plus the sure-yes and sure-no lines and the thresholds. Every scoring skill reads it. This skill writes one with the person, in the exact file format of `skills/_template/references/deliverable-rubric.md`, and saves it to Quiver.

## Intake

1. **Context.** `get_context`, then read only `brandVoice`, `wordsToUse`, `wordsToAvoid`, `positioningStatement` and the audience entry when an audience is set. The voice fields feed the sure-no lines; positioning helps write "what's scored" in the workspace's terms.
2. **Existing rubric.** `get_rubric(output_type, audience)` when that tool exists; otherwise `list_artifacts(type: "rubric")` and match the title `Rubric: <output_type>`, then the `audience` in the body. The result's `match` says what came back. A rubric for the same audience (`audience`), or a `general` one when this run names no audience, is the one this run edits. When this run names an audience and the match is `general` or `other_audience`, that rubric is the starting point for a new one, and it stays as it is.
3. **Shipped rubric.** Find the skill whose `artemis-output-type` equals the output type and read its `references/<deliverable>-rubric.md`. The skill is often named differently (`page-copy` is shipped by `copywriting`), so look it up by output type, never by guessing a folder: `list_skills` gives each skill's output type when that tool exists; else open the installed skill whose description covers that output and check its `artemis-output-type`. Its rubric sits in that skill's own `references/` folder. Say no shipped rubric exists only after that check, or when the person says so. That is the starting point offered to the person.
4. **Examples.** `list_artifacts(type: <the matching Quiver artifact type>, status: "live")` for outputs the workspace shipped; the person may also paste or link outputs.
5. **Memory.** `recall(query: "rubric for <output_type>", scope: "me")` and the same with `scope: "workspace"`, when the memory tools exist.
6. **Questions.** Ask only what Quiver didn't answer. When the person names an audience slug that context doesn't hold, use the slug as given (the rubric's `audience` is a label, not a lookup), say in one line that context has no entry by that name, and continue; never stop on it. When a workspace rubric exists, confirm instead of re-asking: "The workspace rubric for launch-kit has six dimensions and high at 8. Editing that one?"

## Method

The interview and the writing rules are in `references/method.md`.

1. **Pick the output type.** It must equal a skill's `artemis-output-type` slug, or a new slug the person names for a custom skill (lowercase kebab-case). Audience is optional; a rubric with an audience applies only to that audience's runs.
2. **Choose the starting point.** In order: the workspace rubric (edit it, or start from it when it covers a different audience), the shipped rubric (offer it: "The launch skill ships a rubric with six dimensions. Start from it?"), or nothing (a custom output type). Recommend the shipped rubric whenever one exists; a rubric written from nothing drifts from the skill's method.
3. **Interview.** When a shipped rubric exists and the request names the output type, draft first: write the rubric from the shipped one plus context (steps 4 to 7), say which skill's rubric it starts from, show it, and put the interview questions it did not answer under the draft as optional tuning, never before it. Otherwise six questions, one at a time, skipping any the starting point answers to the person's satisfaction:
   1. Who reads this output, and what do they do right after?
   2. Show me one you would ship as is. What makes it good?
   3. Show me one you would never ship. What is the first thing wrong?
   4. What would make you stop reading in the first ten seconds?
   5. What must be checkable without opening anything else (a link, a number, a command)?
   6. How strict: should most drafts land a decision, or most go straight through?
4. **Write the dimensions.** Four to eight. Each comes from the skill's method or from an interview answer, never from general taste. Each gets: name, **What's scored**, a 0/2/4/5 **Score guide** where every level is a concrete, observable description, and **Maps to** (one of the seven journey stages Discovery, First Impression, Onboarding Setup, First Value, Adoption, Expansion, Advocacy; an AARRR stage; or Cross-cutting). Judgment: when two answers point at the same property, merge them into one dimension; when a dimension can't be scored from the output alone, cut it.
5. **Write the lines.** Sure yes: two to four lines, each checkable in the output. Sure no: always "Uses a word from `wordsToAvoid`." and "States a figure, customer or quote not in context, research or a cited source.", plus one or two from question 3 and 4.
6. **Set thresholds.** `high` and `low` on the 0 to 10 scale. Default `high: 8`, `low: 5`. Stricter (question 6 says most should land a decision): `high: 9`. Looser: `low: 4`. Never below `low: 3` or above `high: 9`.
7. **Score the draft.** Score the drafted rubric against `references/rubric-rubric.md` (conventions section 6), inline: set aside the interview and score only the draft. Fix any dimension that scores 2 or lower before showing it.
8. **Show and confirm.** Show the full rubric as the file itself, in the format of `references/rubric-template.md`: the frontmatter block first (its `---` line opens the text, also in the saved draft artifact, with no title above it), then every heading and label as written there. Then ask the decision question below. Apply edits the person gives and show it again.
9. **Save on yes.** New: `save_artifact(type: "rubric", title: "Rubric: <output_type>", content: <the rubric as JSON>, skill_used: "artemis:rubric", tags: ["artemis", "rubric", "<output_type>", "<audience slug>"])`. The title is `Rubric: <output_type>` with or without an audience: never add the audience to it. Quiver tells two rubrics for one output type apart by `output_type` and `audience` in the body. Quiver stores a rubric as JSON and refuses Markdown: the shape is in `references/method.md`, "Saved form". When Quiver refuses the `rubric` type itself, save with `type: "other"`, the same title and tags, and say so. Existing: `update_artifact(artifact_id, content)`; the old version stays in its history. Set `"shipped": false`, and `audience` to the slug; leave `audience` out when the rubric covers every audience.
10. **Carry out a yes on a kept draft.** An unattended run can't wait for the yes, so it keeps the draft and raises the decision with this action (see Output):

    ```json
    { "skill": "rubric", "params": { "step": "save", "draft_artifact_id": "<the draft's id>", "output_type": "<output_type>", "audience": "<slug, left out for every audience>", "update_artifact_id": "<the existing rubric's id, left out for a new one>" } }
    ```

    `artemis:decisions` runs this step when that decision is answered yes, and nothing runs before. Read the draft with `get_artifact(draft_artifact_id)` and take the JSON block under its "Saved form" heading, unchanged. Check that its `output_type` and `audience` are the ones in `params`. With `update_artifact_id`, `update_artifact` on that rubric. Without it, check with `get_rubric` that no rubric for the same output type and audience was saved in the meantime, then save it as new (step 9). Then `complete_decision` with the rubric's URL. On a missing draft, a mismatch, a rubric saved in the meantime or a refused save, change nothing and `complete_decision` with the error. Quiver lets only a person's key write a rubric: with the agent's key, leave the decision answered and say a person carries it out in a session.

## Output

- **Deliverable.** One rubric file following `references/rubric-template.md`, which is the format of `skills/_template/references/deliverable-rubric.md`. Match the specificity of `references/example-quillstack.md`, not its dimensions or thresholds.
- **Becomes.** One Quiver artifact titled `Rubric: <output_type>`, type `rubric`, or an update of the existing one. In an unattended run, a draft artifact and the decision that points to it, and no rubric until the yes.
- **Score.** Against `references/rubric-rubric.md`, routed by conventions section 6. Below `low` after one redraft, show the score and the lowest dimension with the decision.
- **Unattended runs (conventions 11a).** Never stop on the interview or the audience: draft from the shipped rubric, or, when none exists, answer all six interview questions yourself from context and the request before writing a dimension. Show those answers as a table in the final message, one row per question: the question, the assumed answer, what it rests on, and the dimension or line it became. Before showing the draft, check it against the table: every dimension's name stands in the last column of a row. One that was added from context, from another rubric or to reach a count has no row: cut it, even when it sounds right. Four dimensions with rows beat seven without. State the other assumptions (audience label, thresholds) there too and create no decision for any of them. Score the draft and show it in full. Then keep it: `save_artifact(type: "other", title: "Draft rubric: <output_type> <YYYY-MM-DD>", content: <the rubric as shown, then "## Saved form" with the JSON from step 9 in a json code block>, skill_used: "artemis:rubric", tags: ["artemis", "rubric-draft", "<output_type>"])`, with no `score`. It is never type `rubric` and never titled `Rubric: <output_type>`, so no skill scores against it. End with the one save decision below.
- **Ends with.** One `yes_no` decision, asked in the session because the person is present: "Save this as the workspace's rubric for <output_type>?" with the score and the biggest reason. The question or its reason names the exact title it saves under, `Rubric: <output_type>`, the audience when there is one, and whether a yes saves a new rubric or updates the existing one. In an unattended run, raise it with `create_decision`, with the draft as `artifact_id` and the action from step 10. The workspace's rubric is neither saved nor changed before the yes.

## Pitfalls

- Score guides that say "good", "strong" or "clear" without saying what the reader sees. Each level describes the output.
- Dimensions that need information outside the output ("drove signups"). Those are results, not quality.
- Dropping the two standard sure-no lines.
- Writing a rubric from nothing when a shipped one exists.
- Stopping to ask about an audience or the interview before any draft exists when a shipped rubric is there to start from.
- Changing the file format: frontmatter keys, the 0/2/4/5 levels, Total, Sure yes, Sure no, Shape. Scorers parse it.
- Raising the save decision without a kept draft behind it. A yes days after the run has nothing to save.
- Saving a second rubric for the same output type and audience.
- Putting the audience in the title. It goes in the body and the tags.

## Related

- `artemis:onboarding`: saves several shipped rubrics at once during setup.
- `artemis:context-health`: finds rubrics that contradict the voice or wordsToAvoid.
- `artemis:decisions`: when an agent decision asks for a rubric to be confirmed.
