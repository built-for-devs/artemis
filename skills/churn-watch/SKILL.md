---
name: churn-watch
description: "When the person wants to know which customer accounts are going quiet or down, the reason if it is known, and a draft for each. Also use when they say 'who might churn', 'accounts going quiet', 'usage drop', 'at-risk customers', 'check on accounts before renewal', 'run the churn check', or, casually, 'anyone slipping away'. For cancel flows, save offers and failed-payment recovery, see churn-prevention. For accounts ready for more, see expansion-plays. For survey scores, see nps."
metadata:
  artemis-inputs: "audience (optional), threshold (optional, default 2 signals), lookback in days (optional, default 28)"
  artemis-reads: "positioning, audience, voice, proof, learnings"
  artemis-pulls: "research, quotes"
  artemis-writes: "artifact, task, decision, metrics, run-state"
  artemis-adapters: "crm, analytics"
  artemis-output-type: "churn-watch"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Churn watch

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, the audience entry, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`, and `learnings` when present (what earlier check-ins found).
2. **Adapters.** The workspace's `crm` adapter supplies accounts: owner, plan, annual value, renewal date, contacts with titles, last contact and notes. The workspace's `analytics` adapter supplies usage by account. Both are required. When either is missing, stop at the step that needs it: "This step needs crm (Attio, HubSpot, Airtable, Folk or a Notion database) and analytics (PostHog, GA4 or Plausible). Connect them and run again."
3. **Run state.** Always call `last_seen("churn-watch")` before pulling accounts. Keep the `run_id` `get_skill` returned, if any (conventions section 11b). `last_seen("churn-watch")` returns the account and signal pairs already raised.
4. **Reasons on record.** `list_research_entries` and `list_quotes` mentioning the account, so a reason the account gave earlier is used and attributed.
5. **Memory.** `recall(query: "churn watch", scope: "me")` and `recall(query: "churn watch", scope: "workspace")` when the memory tools exist.
6. **Rubric.** `get_rubric(output_type: "churn-watch", audience)`. When there is none, in a session offer to save the shipped one in `references/churn-watch-rubric.md` (conventions section 5 step 2); unattended, or if declined, score against it and say so. Skip this step on a silent run.
7. **Questions.** Ask only what Quiver, the CRM and analytics don't answer: which event stands for real use of the product, and where the CRM records a customer's planned pause. Never ask in an unattended run (conventions 11a): state the settings as assumptions. "Same as last week" means the settings of the last churn-watch run (its finding or artifact), and the defaults when there is none. Settings stated in the request win. With a person in the session, ask as above.

## Method

Load `references/method.md` for the signal definitions, the usual-range rule and the draft rules.

1. **Pull the accounts.** From `crm`: paying accounts older than 8 weeks, with owner, annual value, renewal date, contacts and last-contact notes. Skip accounts with a recorded pause or planned wind-down; list them as excluded with the note. When every account is excluded (new, paused, in an owner conversation), nothing is left to score: skip steps 2 to 8, go to step 9 and print the silent line, and ask nothing about analytics events.
2. **Pull usage.** From `analytics`: weekly active users, key events and last admin activity per account, for the 8 weeks before the lookback plus the lookback. An account with under 8 weeks of data is skipped and counted in the coverage line.
3. **Compare each account to itself.** The usual range runs from the second-lowest to the second-highest of the account's own eight weekly points that precede the two weeks under test. A reading below the range for both of those weeks is a drop. Never compare an account to the average account.
4. **Score the signals.** Six signals, each 0 or 1: usage drop (active users or key events below the usual range for two weeks), breadth loss (a feature or team that was active in the prior 8 weeks has no events for 21 days), idle seats (at least half of paid seats inactive for 28 days), champion change (the named contact left or the CRM shows a new owner on their side), silence (no contact in either direction for 45 days), renewal pressure (renewal inside 90 days with any other signal present). An account is flagged at or above the threshold.
5. **Remove what does not belong.** Take out seasonal accounts (the same weeks last year were also low, when a year of data exists), accounts already in a conversation the owner logged in the last 14 days, pairs already raised (`last_seen("churn-watch", keys: [<account id>:<signal>, ...])` with the pairs you are about to flag; its `seen` list names them), and accounts `expansion-plays` raised in the same period (`list_artifacts(type: "other")`, then `get_artifact` on its latest one from this lookback; with none, nothing is excluded for it). An account whose usage is growing is left out too, with the reason "growing" (and "raised by expansion-plays" when that artifact names it). List each one with its reason, and name in the coverage section any of these checks that matched nothing.
6. **State the reason, if known.** From a source: a research entry, a quote, a CRM note, an owner statement. Write it with the source. If no source, write `reason unknown` and the draft becomes a check-in that asks. Never infer a reason from the usage shape alone.
7. **Write the draft.** A short note from the owner to the named contact. It notes the change in their terms, offers one specific help (a walk-through of the part they stopped using, a call with someone who knows their setup), and asks one question. It does not lead with renewal, discount or cancellation, and does not claim what the product will do for them.
8. **Prioritize and create owner tasks.** Rank by annual value at risk, then days to renewal, then signals met. Cap at the number owners can work, default 10. Each flagged account gets a `create_task` for its owner ("Call Ansel Park at Corvid Health about the drop in teardown events, by 2 Dec") that applies whether or not the draft is sent.
9. **Apply the silent rule.** When no account meets the threshold, print only `churn-watch: nothing new (threshold <n>).` and save nothing, raise nothing.
10. **Record.** `record_metrics` with `accounts_flagged_churn` (source `crm`, period `point`). `mark_seen("churn-watch", [<account id>:<signal>])` for each account raised. When `get_skill` returned a `run_id`, finish that run with `run_finished(run_id, status, summary)`; with no `run_id`, skip run records (conventions section 11b), and print it.

## Output

- **Deliverable.** Follows `references/churn-watch-template.md`, every section in order and within its word range. Match the specificity of `references/example-lumen-relay.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Churn watch <YYYY-MM-DD>", skill_used: "artemis:churn-watch", tags: ["artemis", "churn-watch", "<audience slug>"])`, plus one `create_task` per flagged account. A same-day rerun uses `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6. The final message lists every dimension with its 0 to 5 score, the total out of the rubric's maximum, the sure-yes and sure-no check and the shape paragraph, so the owner sees what is weak.
- **Ends with.** One `yes_no` decision per flagged account: "Send the check-in to <contact> at <account> as drafted?", each with the score, the biggest reason (the strongest signal with its numbers and period), and the evidence link (the analytics query or CRM record). When the named contact has left and the CRM shows no other, it is still a `yes_no`: "Send the check-in to <account> once <owner> has found the new contact?", and the owner task is to find them. A yes hands the draft to the account owner, who sends it; the skill sends nothing.

## Pitfalls

- Comparing accounts to each other. A small team with steady use is not at risk because a large team uses more.
- Naming a reason the usage cannot show. A drop has many causes.
- Leading the note with the renewal date. It reads as a sales call.
- Raising an account in the middle of a conversation its owner already has.
- Flagging seasonal dips.
- Offering a discount or a save offer. Those belong to `artemis:churn-prevention` and need a person's approval.

## Related

- `artemis:expansion-plays`: accounts ready for more; runs beside this one.
- `artemis:churn-prevention`: cancel flows, save offers, failed-payment recovery.
- `artemis:nps`: survey scores that explain a drop.
- `artemis:customer-research`: interviews with accounts that left.
