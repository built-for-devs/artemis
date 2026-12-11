---
name: advisory-board
description: "When the person wants to set up or run an advisory board of customers, practitioners or open-source maintainers for a developer product: who to invite, what to ask them, how often to meet, how to prepare each meeting and how to follow up. Also use when they say 'customer advisory board', 'developer council', 'who should advise us', 'prep the advisory call', or 'what do we do with the advisor notes'. For one-off customer interviews, see interview-guide. For a champion or ambassador program, see ambassador-program."
metadata:
  artemis-inputs: "audience, board purpose, candidate source, meeting cadence, meeting notes or transcript"
  artemis-reads: "positioning, audience, voice, proof, hypotheses, objections"
  artemis-pulls: "research, quotes"
  artemis-writes: "artifact, research, task, context-proposal, decision"
  artemis-adapters: "crm, email, meetings (optional)"
  artemis-output-type: "advisory-board-plan"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Advisory board

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, the audience entry, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `proofPoints`, `activeHypotheses`, `objections`.
2. **Lists.** `list_research_entries` filtered to the audience, including any entry from an earlier board meeting. `list_quotes` for people who already said something specific enough to invite.
3. **Memory.** `recall(query: "advisory board", scope: "me")` and `recall(query: "advisory board", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `advisory-board-plan` (conventions, section 5). When there is none, offer the shipped one in `references/advisory-board-rubric.md`.
5. **Mode.** Setup (no board artifact exists), meeting prep (a board artifact exists and a meeting is named), or follow-up (notes or a transcript are passed in). `list_artifacts` rows carry no tags: look for an artifact whose title starts `Advisory board:` and open it with `get_artifact`. Match it on the board's name or audience. When this board has one, the mode is prep or follow-up, never setup, and every save is `update_artifact` on that artifact. A request for a board for another audience is setup of a new board with its own artifact.
6. **Questions.** Ask only what Quiver didn't answer: the decisions the team wants advice on, the number of seats, and what the team can offer members. Confirm context in one line: "Context says the audience is platform engineers at companies with 50 to 500 engineers. Should the board come from that audience?"

## Method

Load `references/method.md` for the seat mix, the conflict check, the charter wording and the note-to-position procedure.

1. **Name the decisions.** A board advises on decisions the team has not made. Take two to four from the person. When they name none, propose two from `activeHypotheses`, `objections` and the open questions in research, and list them as assumptions. If the team would not change its mind on any of them, the thing being described is a community event, not a board; say so and point to `artemis:community-marketing`.
2. **Design the seats.** Six to twelve seats, each with a profile and the reason it exists: users by stack and size, a skeptic, someone who evaluated and chose a competitor (from win-loss research when it exists), and for open-source products a maintainer of an adjacent project. A board of only heavy users advises toward more of what they already have.
3. **Find candidates.** Use the workspace's `crm` adapter to list contacts by stage and read fields for role, company, usage and last contact. Add people from `list_quotes` and research entries. In setup mode with no `crm` adapter, stop here. Write sections 1 and 2 only (the decisions and the seats), in the final message. Write no candidate names or table, no charter and no invitations, save no artifact and raise no decision. End with: "This step needs crm (Attio, HubSpot, Airtable, Folk or a Notion database). Connect one and run again." Quote and research people from `list_quotes` are not candidates until the CRM check can run.
4. **Check conflicts.** Every candidate row gets all three checks, in this form: `Competitor, investor or vendor: <none found | flagged: evidence | unknown>; Person is: <employee | contractor | paid advisor | unknown>; Employer restriction on advisory roles or gifts: <flagged: evidence | unknown>`. Never leave one out for a candidate. Each `unknown` becomes a line in Open decisions: one line per candidate who has any, so the names there match the candidate rows one for one. The team decides on flags.
5. **Write the charter.** Term, time commitment, what members get, what they do not get (no veto, no guarantee a recommendation is followed), confidentiality, how a member leaves. The two limits (no veto, no guarantee) are what "advisory" means: write them as plain charter lines every time, never as "not stated" or as something to confirm. For the rest, state only what the team has stated. Anything else becomes an open decision. Do not invent compensation.
6. **Set cadence and format.** Meeting rhythm from the person. One decision per half of the meeting, pre-read before, notes owner named, an async channel between meetings.
7. **Build the meeting pack (prep mode).** Pull research and feedback since the last meeting and the active hypotheses. For each decision asked: the question in the audience's own words (`customerLanguage`), the material shown, minutes, who leads (the decision's Owner from section 1; every slot names a lead, a person's name: when a decision has no owner, the program owner leads it and that is stated as an assumption). Pre-read of two pages at most. Sending the pre-read to members is a decision.
8. **Follow up (follow-up mode).** From notes or a transcript (the `meetings` adapter when connected, otherwise pasted notes), write each member's position per decision, the dissent, and what the team will do. Save a research entry with `save_research_entry`. Create one task per commitment the team made in the notes, and no other tasks; anything else (a member to follow up, a check to run) goes under Open decisions. Start each task's description with `Owner: <name>`, and set `assignee_id` when the owner is a Quiver user. Where the advice changes a fact about the product or audience, call `propose_context_update` with the evidence. Draft the "you said, we did" message to members. It goes out only on a decision answered yes: never call an email operation in the run that drafts it, for one member or for all, and first raise the decision in Output.
9. **Keep records.** `advisor_status` and `last_meeting_attended` in the CRM, through the field mapping in the `integrations` config.
10. **Score and save.** Fill `references/advisory-board-template.md`, score against the rubric and route by conventions section 6.

## Output

- **Deliverable.** Follows `references/advisory-board-template.md`, every section in order and within its word range. Match the specificity of `references/example-fennick.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact per board: `save_artifact(type: "other", title: "Advisory board: <board name> <YYYY-MM-DD>", skill_used: "artemis:advisory-board", tags: ["artemis", "advisory-board", "<audience slug>"])`. Runs on an existing board call `update_artifact` on it: prep replaces section 6, follow-up appends rows to section 7. Research from meetings goes to `save_research_entry`; commitments become `create_task`; advice that changes product or audience truth becomes `propose_context_update`.
- **Score.** Against the rubric, routed by conventions section 6. The result contacts outside people, so it always becomes a decision.
- **Ends with.** D1, a `yes_no`: "Adopt this advisory board plan as drafted?" with the score, the biggest reason and the evidence link. In prep mode: "Send the pre-read to the 7 members as drafted?", always this `yes_no`, also when the sender, the addresses or the date are still missing (they go in its summary, never in an `answer` decision that replaces it). In setup mode, one `yes_no` for the invitation batch: "Send the 8 invitations as drafted?" In follow-up mode: "Send the 'you said, we did' note to the 7 members as drafted?" Each carries `action: { "skill": "decisions", "params": { "mode": "adapter", "adapter": "email", "operation": "send_to_list", "payload": { "audience_id": "<the board's list in the email tool>", "from": "<sender>", "subject": "<subject>", "body_html": "<html>", "body_text": "<text>" } } }`. When the board has no list in the email tool, raise one decision per member with `"operation": "transactional"` and `"payload": { "to": "<email>", "subject": "<subject>", "body_html": "<html>", "body_text": "<text>", "idempotency_key": "advisory-board:<artifact id>:<email>" }`. The decision's `summary` shows the payload in full, per conventions section 9. Each runs only on a yes, then `complete_decision(id, result_url | error)`.

## Before you finish

1. When the deliverable exists, the last decision is the `yes_no` named above, even when inputs are still open. Put open items under Open decisions in the deliverable; do not raise `answer` decisions for them.
2. Every candidate row has all three conflict checks.
3. No email operation was called in this run, unless the run is carrying out a decision that was already answered yes. Being asked what to do with the notes is not a yes.

## Pitfalls

- A board whose agenda is product updates. Members come to be asked, not told.
- Seating only friendly heavy users. Add a skeptic and someone who chose a competitor.
- Promising that members shape the product. State what the team will do with advice and what it will not.
- Paying or gifting members without checking the member's employer rules.
- Notes that record what the team said instead of what each member said, per decision.
- Quoting a member in public material without their written consent.

## Related

- `artemis:interview-guide`: scripts for one-to-one conversations.
- `artemis:research-ingest`: turns meeting notes into a research entry.
- `artemis:ambassador-program`: members who want to advocate publicly.
- `artemis:community-marketing`: where a community event belongs when no decision is on the table.
- `artemis:win-loss`: source of candidates who chose a competitor.
- `artemis:office-hours`: open sessions with a wider group.
