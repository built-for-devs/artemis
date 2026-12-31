---
name: content-recycle
description: "When the person wants published posts redrafted in new formats: a thread, a doc, a script, a newsletter block, from the posts that earned it. Runs on demand or on a recurring schedule; says nothing when no post clears the threshold. Also use when they say 'recycle our best posts', 'turn the old articles into threads', 'what can we reuse from the blog', 'repurpose the webhook post' or 'anything worth redoing from last quarter'. For a first draft of new content, see content-draft. For promoting a post that just went live, see distribution. For refreshing a post's facts in place, see content-strategy."
metadata:
  artemis-inputs: "audience, window, formats"
  artemis-reads: "audience, voice, authorVoices, proof, learnings"
  artemis-pulls: "content, calendar, metrics"
  artemis-writes: "artifact, content, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "content-recycle"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Content recycle

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only: the audience entry, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `authorVoices` (the list; read the one a piece needs with `get_author_voice`), `customerLanguage`, `proofPoints`, `learnings`. A missing `learnings` field is named in the coverage line.
2. **Lists.**
   - `list_content(status: "published")`, then `get_content` on each row to keep those whose tags name the audience: the candidates.
   - `get_content_metrics(content_id: "<id>")`, one call per candidate, every run: the metrics the workspace logs (views, reads, clicks, signups) and their trend. The `metricSnapshots` that `get_content` returns do not replace this call.
   - `get_content_calendar`: formats already planned or published for each candidate, so a format that exists is not redrafted.
   - `list_content`, then `get_content` on each row to find records whose tags include `recycled-from:<id>`: what was already recycled.
3. **Run state.** When the tools exist, `last_seen(source: "content-recycle")` returns keys already handled (`<content id>:<format>`). Skip those.
4. **Memory.** `recall(query: "content recycle", scope: "me")` and `scope: "workspace"`: formats this team will not make, channels they skip.
5. **Rubric.** Look up the workspace rubric for `content-recycle` (conventions, section 5); otherwise offer the shipped one in `references/content-recycle-rubric.md`.
6. **Questions.** Confirm window, formats and audience in one line, from the input or the defaults, and ask nothing else. In a session: "Published posts at least 90 days old, formats thread and doc, for <audience>. Right?" In an unattended run the final message starts with this line, before any heading or result, filled in and on one line:

   `Assuming: published posts at least 90 days old, formats thread and doc, for <audience>.`

   It is the whole statement of window, formats and audience: don't repeat them in an assumptions list. Any other assumption is one more sentence on the same line.

## Method

Load `references/method.md` for the candidate score, the format table and the freshness check.

1. **Build the candidate list.** Published posts for the audience that are at least 90 days old and have not been recycled in the last 90 days.
2. **Score each candidate** on the 10-point candidate score in `references/method.md`: performance, evergreen, format gap, recency of last recycle. Keep those at or above the threshold, 6.
3. **Silent rule.** When no candidate clears 6 and no refresh task is needed, the whole output is `content-recycle: nothing new (threshold 6).` No artifact, no decision. Stop.
4. **Check freshness.** This step always runs, even when the person says the post was true when written or asks to skip it. Say so in one line ("Running the freshness check anyway"). It runs on every post that scored 6 or more, before formats are chosen, also one that then turns out to fit no format: each gets its claims as rows in the freshness table. A claim is a statement of fact the post makes about the product, a customer, a result, a third party, a date or a version, and every figure given as a measured result. The post's advice to the reader (do this, avoid that, and why, in its own words) is the material being recycled, not a claim: it gets no freshness row and is not cut for lack of a record. For each post, compare its claims with `proofPoints`, its product statements with the current documentation or context, and its dated references. Each claim gets one of three outcomes, and every row names the record it was checked against (an id, a context field or a URL; for a claim with no record, the records searched). The source post is not a record of its own claims.
   - **Supported** by a record: `keep`.
   - **Contradicted** by a record: the candidate does not get recycled. `create_task` "Refresh '<title>': <what changed>" naming the claim and the record that contradicts it, list the claim in the freshness table as "no longer true", and move on. A post that is a stale refresh task is not redrafted in any format, even when asked for by name.
   - **No record** either way: the claim is cut from every redraft, and its row says `cut: no record`. If the post cannot fill a format without it, skip that format and name the cut claim as the reason. A claim with no record is never kept as general knowledge, common practice or "widely known".
5. **Choose formats.** Up to two formats per candidate from the format table, chosen by the audience entry (where they read) and by what the post's content supports. Every format the person asked for (or the default formats) is produced from at least one kept candidate that can fill it. A requested format is left out only for a reason a reader can check, named under Skipped: the calendar or a `recycled-from` record already has it, its dedupe key was seen, memory says the team does not make it, or no kept candidate holds the material the format's shape needs (for a doc: steps, rules or fixes a reader can carry out). A short source makes a short piece; length alone is not a reason to skip.
6. **Redraft.** A new format is a new piece, not a cut-down copy. Lead with the part of the post the metrics say readers valued, add what is new for this format (a worked example in a doc, a sharper claim in a thread), and link to the source post once. Use `brandVoice`, `wordsToUse`, `customerLanguage`; never `wordsToAvoid`. A redraft of a bylined post keeps the byline, and its author voice when it has one, on the page and in the saved record, set or cleared as conventions section 4a says.
7. **Check claims.** Every claim in a redraft has a `keep` row in the freshness table. A redraft may drop claims; it may not add them, and it carries none marked `cut: no record`.
8. **Score** each redraft against the rubric. A sure-no hit is a low. Below `low`: redraft once against the two lowest dimensions, rescore, and if still low, leave it out and list it under skipped with the reason.
9. **Before you finish.** Check: the final message starts with the `Assuming:` line of Intake step 6 (a silent run prints only its one line); `get_content_metrics` was called for every candidate; every candidate has its four-part score in the output; every post in the candidates table with a score of 6 or more has at least one row in the freshness table, whether or not it was redrafted, and every row names a record; the final message lists each claim cut for no record; each requested format has a redraft or a checkable reason under Skipped; each redraft has a "what is new" line, a rubric score and a `save_content` call tagged `recycled-from:<id>`; each redraft has one `yes_no` decision with the action for its format.
10. **Save and decide.** As in Output. Then `mark_seen` with source `content-recycle` and one key per saved redraft, such as `lmf-0042:social_thread`, when the tools exist.

## Output

- **Deliverable.** Follows `references/content-recycle-template.md`, every section in order and within its word range. Match the specificity of `references/example-hearthstack.md`, not its channel mix, lengths or numbers.
- **Becomes.** One artifact for the batch: `save_artifact(type: "content_strategy", title: "Recycle batch: <audience slug> <YYYY-MM-DD>", skill_used: "artemis:content-recycle", tags: ["artemis", "content-recycle", "<audience slug>"])`, holding the full redraft text for review. Each redraft is also a content record: `save_content` with `content_type` `social_thread`, `video_script`, `newsletter` or `doc`, `body` the redraft, and `tags: ["artemis", "content-recycle", "recycled-from:<source id>"]`; it saves a draft. Same-day rerun: `update_artifact` and `update_content` on those already saved. Refresh tasks are `create_task` items.
- **Score.** Per redraft against the rubric, routed by conventions section 6; the batch score is the lowest redraft score kept.
- **Ends with.** One `yes_no` decision per redraft through `create_decision`: "Approve the <format> of '<source title>' as drafted?", with `recommend`, `reason`, `score`, `artifact_id` (the batch), `evidence_url` (the source post's metrics or its live URL). The `action` depends on the type: `doc` goes to `{ "skill": "content-publish", "params": { "content_id": "<id>", "target": "pr" } }`; `social_thread` goes to `{ "skill": "social-publish", "params": { "content_id": "<id>", "channel": "linkedin" } }`; `newsletter` and `video_script` records have no `action`, and a yes marks them ready for `artemis:newsletter` and for the person who records. Without `create_decision`, end with the Decisions block from conventions section 9.
- **Coverage line.** Candidates considered, kept, skipped, refresh tasks created, metrics read.
- **Cut claims.** When any claim is `cut: no record`, the final message lists each one after the coverage line, as in the template's `Cut for no record` list: the claim, its post and the records searched. Then one line: "Send a record for any of these (a proof point, research entry or doc URL) and the next run can keep it."

## Pitfalls

- Cutting a post into a thread by deleting paragraphs.
- Recycling a post whose claims have moved on. File a refresh task instead.
- Producing something every run to look busy. Below the threshold the output is one line.
- Choosing formats the audience does not read.
- Adding a claim the source post never made.
- Recycling the same post and format twice.
- Publishing or posting. A decision answered yes does that, through the skill named in its action.

## Related

- `artemis:content-draft`: new posts from the calendar.
- `artemis:distribution`: per-channel drafts for a post that just went live.
- `artemis:content-publish`: carries out the yes on `doc` redrafts.
- `artemis:social-publish`: carries out the yes on `social_thread` redrafts.
- `artemis:newsletter`: takes approved newsletter blocks into an issue.
- `artemis:content-strategy`: the calendar, pillars and the refresh policy.
