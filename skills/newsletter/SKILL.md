---
name: newsletter
description: "When the person wants a newsletter issue written from the period's published content, launches and signals, in the workspace's voice, and pushed to the email tool as a draft. Also use when they say 'write this month's newsletter', 'put together the issue', 'what should go in the next send', 'newsletter draft', 'roundup of what we shipped and wrote' or 'push the issue to Loops'. For lifecycle and drip sequences, see emails. For a one-off announcement email, see launch. For cold outreach, see cold-email."
metadata:
  artemis-inputs: "audience, period, issue number"
  artemis-reads: "positioning, audience, voice, authorVoices, proof"
  artemis-pulls: "content, calendar, research, quotes, artifacts"
  artemis-writes: "artifact, content, decision"
  artemis-adapters: "email"
  artemis-output-type: "newsletter"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Newsletter

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only: `positioningStatement`, the audience entry, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `authorVoices` (the list; read the one a piece needs with `get_author_voice`), `customerLanguage`, `proofPoints`.
2. **Period and number.** `list_content(content_type: "newsletter")`: the latest published issue (status published; ignore drafts) gives the number and the end of the last period; the new issue is that number plus one. The new period runs from that date to the issue date. With no earlier issue, ask for both in a session (step 7); in an unattended run the period is the last 28 days and the number is 1, stated as assumptions.
3. **Lists for the period.**
   - `list_content(status: "published")` rows with `published_at` in the period, then `get_content` to keep those tagged with the audience: posts, guides, changelog entries.
   - `list_artifacts` tagged `launch` in the period: announcements and release material.
   - `get_content_calendar` for the period: what was planned and published.
   - `list_research_entries` and `list_quotes` for the audience in the period: the signals (questions customers asked, problems they named).
4. **Adapter.** The workspace's `email` adapter (Resend, Loops or Customer.io) with the list and sender from the integrations config. Drafting needs no adapter; pushing does.
5. **Memory.** `recall(query: "newsletter <audience>", scope: "me")` and `scope: "workspace"` when the memory tools exist: send day, length the person prefers, sections they cut.
6. **Rubric.** `get_rubric(output_type: "newsletter", audience)`. When there is none, in a session say so in one line and offer to save the shipped one in `references/newsletter-rubric.md` with `/artemis:rubric`; if the person declines, or in an unattended run, score against the shipped one and say so.
7. **Questions.** The first line of the final message is exactly one line: "Issue <n>, covering <start> to <end>, for <audience slug>." (no other text on it, period and number both in it). In an unattended run (conventions 11a) never ask: state it as the assumption. With a person in the session, when there is no earlier issue, ask for the period and the number.

## Method

Load `references/method.md` for item selection, subject lines and the carry-out modes.

1. **Pool the items.** Every published piece, launch and signal in the period, each with its source id and link.
2. **Select.** One lead, two to four items. An item stays when it is new in the period, relevant to the audience entry, linkable, and has a next step for the reader. Everything else goes in the "left out" table with a reason. A thin period gets a shorter issue, not filler. When fewer than two items qualify, say so and stop (check every published piece, launch and signal in the period first): "Only one item qualifies this period. A newsletter of one item is a post; run `artemis:distribution` on it instead."
3. **Pick the lead.** The item with the most value to the reader without the product: a finding, a procedure, an answer to a question the audience asked. A launch leads only when the audience entry says they follow releases closely.
4. **Write.** Lead in 120 to 200 words; other items in 40 to 90 words each, each ending in one link. Use `brandVoice`, `wordsToUse`, `customerLanguage`; never `wordsToAvoid`. An issue signed by a person is written in their author voice (conventions section 4a). Signals appear as "A question we got" with the question as the customer asked it and the answer, sourced to the research entry or quote.
5. **Subject and preview.** Three subject options, the strongest recommended, each under 50 characters and specific to the lead. Preview text of 40 to 90 characters that adds to the subject.
6. **Links.** One link per item. UTMs: `utm_source=newsletter`, `utm_medium=email`, `utm_campaign=newsletter-<number>`, `utm_content=<item slot>`.
7. **Check claims.** Every number, name and comparison traces to the item's source or `proofPoints`. The newsletter may shorten a source's claim; it may not strengthen it.
8. **Score** against the rubric, and show the working in the final message: one row per rubric dimension with its 0 to 5 score, then the sum over the maximum, times 10. A sure-no hit is a low. Below `low`: redraft once against the two lowest dimensions and rescore.
9. **Save and decide.** As in Output.

## Output

- **Deliverable.** Follows `references/newsletter-template.md`, every section in order and within its word range. Match the specificity of `references/example-ostrander.md`, not its section mix, lengths or numbers.
- **Becomes.**
  - One artifact with the whole deliverable (plan, subject options, issue, links, sources): `save_artifact(type: "social_content", title: "Newsletter: issue <n> <YYYY-MM-DD>", skill_used: "artemis:newsletter", tags: ["artemis", "newsletter", "<audience slug>"])`.
  - One content record holding what is sent, the recommended subject, the preview text and the issue body: `save_content(content_type: "newsletter", title, body, tags: ["artemis", "newsletter", "<audience slug>", "issue-<number>"])`, which saves a draft.
  - Same-day rerun for the same issue and audience: `update_artifact` and `update_content`.
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** With an `email` adapter connected: one `yes_no` decision through `create_decision`: "Push issue <n> to <email tool> as a draft for <list name>?", with `recommend`, `reason`, `score`, `artifact_id` (the artifact), `evidence_url` (the lead item's source) and `action: { "skill": "newsletter", "params": { "mode": "push", "content_id": "<id>" } }`. The decision's `summary` links the content record. Without an `email` adapter: save and print the issue, raise no decision, and say: "This step needs email (Resend, Loops or Customer.io). Connect one and run `artemis:newsletter` again to push issue <n>." Without `create_decision`, end with the Decisions block from conventions section 9.
- **Coverage line.** Period, items pooled, items used, signals read, adapter.

## Carrying out a yes

This skill also runs on its own decisions, in two modes. It runs only when the decision's status is `answered`, its answer is a plain yes and its `action.skill` is `newsletter`. A decision already `done` or `failed` is never carried out again, so an issue is never sent twice.

- **`mode: "push"`.** First `get_decision` for the id in the request (or `list_decisions(status: "answered")`) and confirm its status is `answered`, not `done` or `failed`, its answer is a plain yes and its `action.skill` is `newsletter`; if not, stop and do nothing. Then, through the `email` adapter, create the issue as a draft with `create_sequence`: `name` "Newsletter issue <n>", one step with the record's subject, `body_html`, `body_text` (preview text and links included) and `delay_days: 0`, and `audience_id` from the integrations config. The result's `status` must be draft and its `url` is the draft URL. The email adapter has no read operation, so the draft cannot be read back from the email tool: after `create_sequence` returns, call `get_content` on the record again and say so plainly ("the adapter cannot read the draft; the record read back after the push matches what was sent to it"), noting the record's `updatedAt`. Then `create_decision` a second `yes_no`: "Send issue <n> to <list name> (<subscriber count> subscribers)?", `summary` saying that the text sent is the Quiver record's, so an edit made in the email tool is not sent, `evidence_url` the draft's URL that `create_sequence` returned (not the lead item's link, which was the first decision's evidence), `action: { "skill": "newsletter", "params": { "mode": "send", "content_id": "<id>", "draft_url": "<url>", "content_updated_at": "<the record's updatedAt at the push>" } }`. Then `complete_decision(<first id>, result_url: "<draft URL>")`. On failure, `complete_decision(<first id>, error: "<step>: <message>")`. Nothing is sent in this mode.
- **`mode: "send"`.** First `get_decision` and confirm its status is `answered`, not `done` or `failed`, its answer is a plain yes and its `action.skill` is `newsletter`; if not, stop and do nothing. Then `get_content` on `params.content_id`: when its `updatedAt` differs from `params.content_updated_at`, the record changed after the draft the person approved, so send nothing, `complete_decision(id, error: "the issue changed after the draft was approved; push it again")` and stop. Otherwise, through the `email` adapter, send the record's text with `send_to_list` (`audience_id`, `from`, subject and bodies from the record). Read the returned `status` back. `complete_decision(id, result_url: "<the send report or issue URL>")`, or `error` on failure. Set the content record's status to the published value its records use.

## Pitfalls

- Padding a thin period with items that are not new.
- A launch as the lead when the audience reads for substance.
- Five links per item. One link, one next step.
- A subject line that promises more than the lead delivers.
- Strengthening a claim while shortening it.
- Pushing and sending in one step. The push creates a draft; the send is its own decision.
- Counting subscribers from memory. Read the count from the adapter.

## Related

- `artemis:content-draft`: the posts that become items.
- `artemis:distribution`: for a single post, in place of a newsletter of one item.
- `artemis:launch`: the launch material an issue pulls from.
- `artemis:emails`: lifecycle and drip sequences, as opposed to periodic issues.
- `artemis:decisions`: answers the push and send decisions in a session.
