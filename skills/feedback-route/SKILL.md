---
name: feedback-route
description: "When a feedback record has been approved for routing and needs to become a ticket in the tracker, or when the person asks to file a feedback record as an issue. Also use when they say 'file this feedback as a ticket', 'send this to engineering', 'create a Linear issue for this', 'route feedback record', or 'answered yes to routing'. Runs only on a decision answered yes, or drafts the ticket and asks. For capturing feedback, see feedback-capture. For telling developers it shipped, see feedback-close."
metadata:
  artemis-inputs: "record_id, decision_id (optional)"
  artemis-reads: "audience, voice"
  artemis-pulls: "research"
  artemis-writes: "artifact, research, decision"
  artemis-adapters: "tracker"
  artemis-output-type: "feedback-ticket"
  artemis-public: "false"
  artemis-decision: "none"
---

# Feedback route

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill files one ticket, and only on a decision answered yes. It never creates, comments on or updates anything in the tracker without one.

## Intake

1. **Decision.** `list_decisions(status: "answered")`. Find the decision whose `action.skill` is `feedback-route` and whose `action.params.record_id` matches the record. The answer must be yes, and the decision must not be `done`. If the input is a `decision_id`, use that one. If no answered yes exists, go to the "No decision" path at the end of the method.
2. **Record.** `get_research_entry` for the record. Read its fields (`feedback-capture`, `references/method.md`): title, type, problem, ask, voices, severity, workaround, credit, quotes, status. Stop when the status is already `routed` and the Ticket field holds a URL: complete the decision with that URL.
3. **Context.** `get_context`, then read only the fields in `artemis-reads`: the audience entry and `customerLanguage`, so the ticket uses the audience's terms.
4. **Adapter.** The workspace's `tracker` adapter (create issue, find issue, get status). When it is missing, stop and say: "This step needs a tracker (Linear, GitHub Issues or Jira). Connect one and run again." In the agent, `complete_decision(id, error: "tracker adapter not connected")` and raise an `answer` decision naming the adapter.
5. **Mapping.** The tracker mapping (project, labels, priority names) comes from the workspace's `integrations` config. When it has no entry for the tracker, ask once: "Which project and labels should feedback tickets use?" and file nothing without an answer. In the agent, raise an `answer` decision and stop.
6. **Memory.** `recall(query: "feedback tickets", scope: "me")` and `recall(query: "feedback tickets", scope: "workspace")` when the memory tools exist, for ticket conventions the person has stated.
7. **Rubric.** Look up the workspace rubric for `feedback-ticket` (conventions, section 5). When there is none, offer the shipped one in `references/feedback-ticket-rubric.md`.

## Method

Load `references/method.md` for the ticket anatomy, the public-tracker rule and the duplicate search.

1. **Check the tracker's visibility.** A public tracker (a public GitHub repo's issues) means everything in the ticket is public. Apply the public rule in `references/method.md`: no names, no company details, no quote from a voice that is not `credit: ok`, no mention of customers' stacks that identify them.
2. **Search before creating.** With the `tracker` adapter's find, search by the record's title terms, the failing behaviour and any error text. A match is an open issue that describes the same cause. If one exists, do not create a ticket: add the record's evidence as a comment (counts, segment mix, quotes allowed by the rule), link the record, set `Ticket` to the existing issue and go to step 7.
3. **Write the title as a problem.** "Retries ignore Retry-After" and not "Add exponential backoff". The developer's proposed fix goes in the body as a suggestion, labelled as the developer's.
4. **Write the body.** Sections in this order: Problem, Who is affected (voice count and segment mix), Evidence (quotes within the rule), Impact (what the developer cannot do, with severity), Workaround, What we do not know, Link to the feedback record. Facts only: no timeline, no promise, no priority claim beyond the record's severity.
5. **Write the acceptance.** One to three observable outcomes a reviewer can check: "A request that receives a 429 with Retry-After: 30 is not retried for 30 seconds." Not "retries work better".
6. **Score the ticket.** Against the rubric, routed by conventions section 6. Below the low line: redraft once. Still low: do not file; `complete_decision(id, error: "ticket scored <n> of 10: <biggest reason>")` and raise an `answer` decision asking what is missing from the record.
7. **File.** With the `tracker` adapter, create the issue with the mapped project and labels. Read back the issue URL and status with the adapter's get status. If creating fails twice, `complete_decision(id, error)`.
8. **Write back.** `update_research_entry` on the record: tags `status:routed`, the Ticket field set to the issue URL, one line "Routed on <date> by decision <id>". If the record already had `status:routed`, change nothing else.
9. **Complete.** `complete_decision(id, result_url: <issue URL>)`.

**No decision.** When the skill is called with a record and no answered decision: draft the ticket by steps 1 to 6, `save_artifact(type: "other", title: "Feedback ticket draft: <record title> <YYYY-MM-DD>", skill_used: "artemis:feedback-route", tags: ["artemis", "feedback-route", "<audience slug>"])`, then `create_decision` of type `yes_no`: "File this ticket for '<record title>' in <tracker name> as drafted?", with `artifact_id`, `evidence_url` (the first source link in the record) and `action: { skill: "feedback-route", params: { record_id: "<id>" } }`. Stop. Nothing is created in the tracker.

## Output

- **Deliverable.** Follows `references/feedback-ticket-template.md`. Match the specificity of `references/example-harbrook.md`, not its lengths, tracker or numbers.
- **Becomes.** One issue in the workspace's tracker (or a comment on an existing one), written through the `tracker` adapter. The record gets `status:routed` and the ticket URL. A draft run saves one artifact (type `other`).
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** `complete_decision(id, result_url)` with the issue URL, or `complete_decision(id, error)` with the reason. The no-decision path ends with a `yes_no` decision instead.

## Pitfalls

- Filing without an answered yes.
- Creating a second ticket for a cause that already has an open one.
- Putting the developer's name, company or private quote in a public tracker.
- Writing the title as the developer's proposed fix.
- Adding dates, priorities or "we will" to the ticket. The ticket states the problem.
- Marking the record routed before the issue exists.
- Using a label or project the mapping does not list.

## Related

- `artemis:feedback-capture`: raises the decisions this skill carries out.
- `artemis:feedback-close`: when the ticket's fix has shipped and the developers should hear.
- `artemis:feedback-trends`: for the volume behind a ticket.
- `artemis:decisions`: answers the route decision and calls this skill on a yes.
- `artemis:dx-notes`: for friction the team hits itself.
