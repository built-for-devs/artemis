---
name: webinar
description: "When the person wants to plan a webinar: the topic, an outline with run of show, registration copy, promotion drafts across email, social and community, and the follow-up sequence for attendees and no-shows. Also use when they say 'plan a webinar on', 'we want to run a live session', 'webinar promo emails', 'follow-up emails for the webinar', 'set up a live demo session', or 'what should our webinar be about'. For the registration page itself, see landing-page. For a conference slot, see talk-and-workshop. For results after the event, see event-roi."
metadata:
  artemis-inputs: "audience, topic, goal, date, hosts"
  artemis-reads: "positioning, audience, messaging, voice, proof, objections"
  artemis-pulls: "research, quotes, content, calendar, campaigns, content-metrics"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "email (optional)"
  artemis-output-type: "webinar-plan"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Webinar

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill plans and drafts. It never sends an email, posts, or schedules anything. Each public piece becomes a decision, and the carry-out happens only on a yes.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `coreProblem`, the audience entry, `messagingPillars`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`, `objections` when present.
2. **Lists.**
   - `list_research_entries` and `list_quotes` filtered to the audience: the questions they ask and the words they use.
   - `list_content` for posts, docs and earlier webinar recordings or plans on the topic.
   - `get_content_calendar` for the weeks around the proposed date, to avoid clashes with launches and sends.
   - `list_campaigns` for the campaign this webinar belongs to, if any.
   - `get_content_metrics` for earlier webinars: registrations, attendance, watch time, if they were logged. Always call it, even when no earlier webinar is known; an empty result is the "no baseline" in step 1 of the Method.
3. **Memory.** `recall(query: "webinars", scope: "me")` and `recall(query: "webinars", scope: "workspace")` when the memory tools exist. Preferred days, hosts and platform rules come back here.
4. **Rubric.** `get_rubric(output_type: "webinar-plan", audience)`. When there is none, in a session offer to save the shipped one in `references/webinar-plan-rubric.md` (conventions section 5 step 2); unattended, or if declined, score against it and say so.
5. **Adapter.** The workspace's `email` adapter (optional). With it, the follow-up sequence can be created in the email tool as drafts when its decision is answered yes, and list names can be read. Without it, the sequence stays in the artifact as copy-ready text, and the coverage line says so in these words: "No email adapter: it would have created the sequence as drafts and read list names; the sequence is copy-ready text and the email decisions use a handoff action."
6. **Questions.** The first line of the final message is `Using: audience <slug>.` The second is `Open inputs:` with each of these two the request did not give, and the value the plan uses: `goal measure (assumed: <measure>)`, `hosts (not named)`; or `none`. The goal measure is given only when the request says what attendees should do or what the webinar is for. A count of signups or registrations is a size, not a goal: the goal measure is still open, and the one assumed is an action from Method step 1, never registrations. Never list or ask for any other input, in a task, the score line or anywhere else: the platform, owner and date are assumptions, written in the plan. With no owner named, the owner is the person who asked (assumed), in the title block and in Collected by. Nothing else is asked in an unattended run (conventions 11a): the goal measure, the hosts, the platform and the date window are taken from the request, else from the most reasonable reading of Quiver, and stated as assumptions. A target number the person gives ("500 signups") with no baseline is recorded as their wish, not set as the target. When the request is only a guest or a change to an existing plan, `list_artifacts(type: "other")`, keep the one tagged `webinar`, and change that plan instead of starting a new one.

## Method

Load `references/method.md` for the timeline, run-of-show timings and email rules.

1. **State the job.** First call `get_content_metrics` (always, even with no known webinar; an empty result is "no baseline"). Then one goal and one measure: registrations that become trials, attendees who start a quickstart, or questions answered. Take a baseline from earlier webinars in `get_content_metrics`; when none, write "no baseline" and set no target.
2. **Choose the topic.** List three candidates from research, quotes and objections, each with the words the audience uses for it and where it appears. Choose the one with the strongest evidence of demand. Title it as the outcome the attendee gets, built on the key words of one `customerLanguage` entry or quote, and write that phrase with its source next to the title in section 1. Record the other two under skipped options.
3. **Fix the format and length.** Talk with questions, live build, panel, or workshop. Default 30 minutes of content and 15 of questions; longer needs a reason. Guests are named only when the person names them; never invent a guest. A guest who "might join" is not confirmed: leave the guest out of promotion copy and the run of show, write the plan so it works without them, and `create_task` to confirm the guest with the owner and a date.
4. **Pick the date.** Two options, midweek, at a time inside working hours for the audience's main timezone from the audience entry, clear of launches and sends on `get_content_calendar`. State the clash check.
5. **Write the outline and run of show.** Minute-by-minute: welcome, the problem, the core teaching, one live element (demo, build or poll), questions, close. Each segment gives its point and its source. No claim without a source in `proofPoints`, docs or research.
6. **Write the registration promise.** One sentence on what the attendee will be able to do, three bullets, host lines (role and what they did, from context or the host). The page is built with `artemis:landing-page`.
7. **Plan the promotion.** A timeline in days before the event, from `references/method.md`, over the channels the workspace has: email list, LinkedIn and X, community, a partner. Draft each piece with UTMs. A channel the workspace lacks is left out and named in coverage.
8. **Write the follow-up sequence.** Two tracks: attendees and no-shows. Each email has exactly one next step, one call to action link, and links the recording. The next step is one action with one verb ("Run the quickstart on one model"); cut any second action joined by "then" or "and", in the table and in the copy. Segment by behavior only if the person says the platform exports it.
9. **Define measurement.** Registrations, attendance rate, watched more than half, questions asked, next-step clicks, and the one measure from step 1. Create a task to paste the platform's report the day after.
10. **Record what was skipped.** Topics, formats and dates dropped, with reasons.
11. **Score and route** by conventions section 6.

## Output

- **Deliverable.** Follows `references/webinar-plan-template.md`, every section in order and within its word range. Match the specificity of `references/example-tidepool.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Webinar plan: <title> <YYYY-MM-DD>", skill_used: "artemis:webinar", tags: ["artemis", "webinar", "<audience slug>"])`, where the date is the event date. A same-day rerun calls `update_artifact`. Tasks with `create_task`: confirm each guest, build the registration page, paste the attendance report the day after the event.
- **Score.** Against the rubric, routed by conventions section 6.
- **No ask tasks.** Never create a task asking who the hosts or the owner are.
- **Coverage line.** Without an email adapter it is exactly: "Coverage: no email adapter. It would have created the follow-up sequence as drafts and read list names; the sequence is copy-ready text and the email decisions use a handoff action."
- **Final message, in this order.** Nothing comes after part 7, not even a closing sentence: that nothing was sent goes in part 2, a step the person must take first goes in Tasks, and a caveat about a decision goes in Assumptions.
  1. The `Using:` and `Open inputs:` lines (Intake step 6).
  2. The artifact link, "Nothing has been sent, posted or scheduled.", and the plan in brief: title and the customer phrase it uses, date, topic, baseline.
  3. `Tasks`: each task created, with its due date.
  4. `Assumptions`: one line each, starting with the goal measure when it was assumed.
  5. The coverage line.
  6. The score line (conventions section 6). Its first fix is a change to the plan's text, never a request for an input.
  7. `## Decisions`: one line per decision raised, with its id, `yes_no`, its question and the recommended answer. Each post has its own line. The block holds only these lines, and the last decision's line is the last line of the message.
- **Decisions.** One `yes_no` decision per item, grouped as follows. The plan is one item. The promotion emails are one item. Each social or community post is its own item. The follow-up sequence is one item. Examples:
  - "Run the webinar 'Catch breaking schema changes before the dashboard does' on Wed 16 Dec 16:00 UTC with this outline?"
  - "Create the two promotion emails in the email tool as drafts for the Tidepool list?"
  - "Schedule the LinkedIn post p1 for Wed 2 Dec 09:00 UTC as drafted?"
  - "Create the follow-up sequence in the email tool as drafts?"

  Each carries `recommend`, `reason`, `score` and `evidence_url` (the research entry that shows demand). Actions: the plan uses `{ "skill": "decisions", "params": { "mode": "set_status", "artifact_id": "art_5a77d3", "status": "approved" } }`; each post uses `social-publish` as in `artemis:social-pipeline`; the email items use:

```json
{
  "skill": "webinar",
  "params": {
    "mode": "create_email_sequence",
    "artifact_id": "art_5a77d3",
    "sequence": "follow-up",
    "state": "draft"
  }
}
```

  **Carry-out, `mode: "create_email_sequence"`.** Runs only for a decision answered yes. Read the artifact, take the named sequence's emails, and call the workspace's `email` adapter `create_sequence` with them as drafts (`state: "draft"`), never sending. Then `complete_decision(id, result_url)` with the sequence's URL in the email tool, or `complete_decision(id, error)` on failure.

  Without the `email` adapter, an email decision's action is `"mode": "handoff"` and a yes hands the copy to the person to load into their tool.

## Pitfalls

- A title that names the product instead of the outcome.
- Inventing a guest, a registration figure or a show-up rate. Without a baseline there is no target.
- A run of show with no live element, or with a demo that has no `artemis:demo-script`.
- Promotion with one email and no reminder.
- A follow-up that sends the same email to attendees and no-shows.
- More than one next step in a follow-up email.
- A date that collides with a launch on the calendar.

## Related

- `artemis:landing-page`: the registration page.
- `artemis:demo-script`: the live demo inside the session.
- `artemis:social-publish`: carries out approved promotion posts.
- `artemis:event-roi`: cost, contacts and pipeline after the event.
- `artemis:content-recycle`: turns the recording into posts and clips.
- `artemis:decisions`: answers and carries out each item.
