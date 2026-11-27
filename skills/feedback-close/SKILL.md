---
name: feedback-close
description: "When fixes have shipped for feedback the workspace captured and the people who raised it should hear back. Also use when they say 'close the loop on feedback', 'who asked for this', 'tell the developers it shipped', 'reply to the issue since its fixed', 'write back the fix to the record', or 'what feedback did we ship this week'. Posts nothing without a decision. For the public update across many fixes, see roadmap-comms. For capturing feedback, see feedback-capture."
metadata:
  artemis-inputs: "record_id (optional), release (optional), since (optional)"
  artemis-reads: "voice, audience"
  artemis-pulls: "research"
  artemis-writes: "artifact, research, decision"
  artemis-adapters: "tracker, repo"
  artemis-output-type: "feedback-close-out"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Feedback close

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill verifies that a fix shipped, writes it back to the feedback record and drafts the reply. A reply goes out only on a decision answered yes.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, and the audience entry (`audiences.<slug>`, else `icpDefinition`).
2. **Queue.** `get_close_the_loop_queue` for the records Quiver says are waiting for a reply. Add `list_research_entries` filtered to `feedback` and `status:routed`, for records with a ticket whose fix may have shipped without reaching the queue. A `record_id` input narrows the run to one record.
3. **Adapters.** `tracker` (get status, find issue) and `repo` (read, diff). Without `tracker`, stop and say: "This step needs a tracker (Linear, GitHub Issues or Jira). Connect one and run again." Without `repo`, stop at the verify step and say: "This step needs a repo adapter (GitHub or GitLab) to confirm the fix is in a release."
4. **Decisions.** `list_decisions(status: "answered")` for decisions with `action.skill` of `feedback-close`: these are replies approved to post (the "On a yes" section below).
5. **Memory.** `recall(query: "feedback replies", scope: "me")` and `recall(query: "feedback replies", scope: "workspace")` when the memory tools exist, for the person's habits on tone and channel.
6. **Rubric.** Look up the workspace rubric for `feedback-close-out` (conventions, section 5). When there is none, offer the shipped one in `references/feedback-close-out-rubric.md`.
7. **Questions.** Ask only what Quiver and the tracker didn't answer: the owner's reason for a declined ticket when the tracker has none. Confirm in one line: "7 records in the close-the-loop queue; checking them against releases since 14 Nov. Right?"

## Method

Load `references/method.md` for the shipped test, the reply anatomy and the channel rules.

1. **Check each record's ticket.** For every record with a Ticket URL, read its status through the `tracker`. Done, declined, duplicate and open are different paths. Open tickets are skipped and listed.
2. **Verify shipped.** A fix has shipped when the tracker says done and the `repo` adapter shows the change merged to the release branch and contained in a tagged release. Merged but untagged is "merged, awaiting release": the record is left as it is and listed under "Not closed". Record the release tag, the change link and the date of the tag.
3. **Check it fixes the problem.** Compare the change with the record's Problem and acceptance. A change that fixes part is "partial": say which part. Do not write "fixed" for a partial fix.
4. **Write back to the record.** `update_research_entry`: tags `status:shipped` (or `status:declined`), a Shipped field with the release tag, change link and date, and the line "Verified by repo and tracker on <date>". `status:closed` is set only after a reply is posted or the person declines to reply.
5. **List who to tell.** From the record's Voices table and its sources: each public thread (issue, forum post, community message) and each private channel (email, ticket) the feedback came from. Respect `credit`: a `credit: no` voice gets no reply that names or implies them; a voice with no reachable channel is listed with "no channel".
6. **Draft one reply per thread.** Per `references/method.md`: what changed, the release and link, how to try it, one line on what was not changed if partial, thanks, an invitation to reply if it does not fix it for them. Facts only. 40 to 90 words. In `brandVoice`; none of `wordsToAvoid`. No promises of anything else.
7. **Handle declines.** When the ticket is declined, draft an honest reply with the owner's reason. If the tracker holds no reason, raise an `answer` decision: "What reason can we give developers for declining 'Retries ignore Retry-After'?" and draft nothing without the answer.
8. **Score.** The close-out against the rubric, routed by conventions section 6.
9. **Raise the decisions.** One `yes_no` decision per reply: "Post this reply on issue #408 in the public repo?", with the artifact, the thread link as evidence and `action: { skill: "feedback-close", params: { record_id: "<id>", thread: "<url>", step: "post" } }`.
10. **Save.** One artifact for the run.

## On a yes

A run started from an answered yes decision with `step: "post"` does only this:

1. Re-read the reply text from the artifact and the thread. If the thread's state changed (the issue was closed by someone, a reply from the team already exists), stop and `complete_decision(id, error: "thread changed: <what>")`.
2. Post to the channel through the adapter that can write there. When no adapter can post to that channel, `complete_decision(id, error: "no adapter can post to <channel>; reply text saved at <artifact url>")` so the owner posts it by hand.
3. `update_research_entry`: tags `status:closed`, a line "Replied on <date> by decision <id>", the reply link.
4. `complete_decision(id, result_url: <the posted reply's URL>)`.

## Output

- **Deliverable.** Follows `references/feedback-close-out-template.md`, every section in order and within its word range. Match the specificity of `references/example-stackwren.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Feedback close-out <YYYY-MM-DD>", skill_used: "artemis:feedback-close", tags: ["artemis", "feedback-close", "<audience slug>"])`. A same-day rerun updates it with `update_artifact`. Each verified record gets `update_research_entry`. Replies are decisions.
- **Score.** Against the rubric, routed by conventions section 6. Public results always become a decision, whatever the score.
- **Ends with.** One `yes_no` decision per reply, numbered D1, D2 in the order of the replies table. A run with no verified fix and no decline prints `feedback-close: nothing new (threshold 1 verified fix).` when scheduled.

## Pitfalls

- Saying "fixed" when the change is merged and not released.
- Declaring a partial fix complete.
- Replying publicly to someone who asked to stay private, or naming someone in a thread they did not write in.
- Closing a record because the ticket closed, with no reply decision answered.
- Promising "more like this" or a date.
- Replying in the same words to ten threads. One reply per thread, each addressed to what that developer said.
- Posting from a stale thread view. Re-read the thread on a yes.

## Related

- `artemis:feedback-capture`: where the records came from.
- `artemis:feedback-route`: files the tickets this skill follows.
- `artemis:roadmap-comms`: public update posts built from shipped feedback.
- `artemis:changelog`: release notes for the fixes themselves.
- `artemis:decisions`: answers the reply decisions and calls this skill on a yes.
