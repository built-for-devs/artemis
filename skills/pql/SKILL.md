---
name: pql
description: "When the person wants to define which accounts count as product-qualified from how they use the product, find the accounts that meet the definition, and hand them to sales with context. Also use when they say 'product qualified leads', 'PQL', 'which free accounts should sales call', 'who is ready to buy', 'sales keeps asking who to talk to', or 'define our qualified account'. For accounts that already pay and are ready for more, see expansion-plays. For accounts going quiet, see churn-watch. For cold prospects, see prospect-scan."
metadata:
  artemis-inputs: "audience, activation definition, sales owner, window, mode (define or flag)"
  artemis-reads: "audience, hypotheses, learnings, objections"
  artemis-pulls: "research"
  artemis-writes: "artifact, decision, task"
  artemis-adapters: "crm, analytics"
  artemis-output-type: "pql-brief"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Product-qualified accounts

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill can run on a schedule as well as on request. It follows the silent rule (conventions, section 7).

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: the audience entry (or `icpDefinition`), `activeHypotheses`, `learnings`, `objections`.
2. **Lists.** `list_research_entries` filtered to the audience, for how buyers describe the moment they decide to pay. `list_artifacts`, then `get_artifact` on the newest artifact titled "Tracking plan" (the milestone definitions) and on the newest titled "PQL brief" for the audience whose `status` is `approved` (the adopted rule). A PQL brief in any other status is not an adopted rule.
3. **Memory.** `recall(query: "product qualified accounts", scope: "me")` and `recall(query: "product qualified accounts", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `pql-brief` (conventions, section 5). When there is none, offer the shipped one in `references/pql-brief-rubric.md`.
5. **Adapters.** Both are required. The `analytics` adapter reads usage per account; when it returns totals and not per-account figures, the usage fields synced onto each CRM record (its `attributes`) are the per-account usage, and the coverage line says so. Read `get_integrations(category: "crm")`: its `stages` field lists the stage values, and you call `list_by_stage` (kind `company`) for each of them. Try that before concluding the CRM is missing or empty. The `crm` adapter reads account stage, owner and open deals. When either is missing, stop and say: "This step needs analytics (PostHog, GA4 or Plausible) and crm (Attio, HubSpot, Airtable, Folk or a Notion database). Connect them and run again."
6. **Mode.** Flag when an adopted rule exists. Define when none does or the person asks to revise the rule. When none is adopted but the D1 of an earlier brief is still `pending` in `list_decisions` and the person did not ask to revise it, draft no second rule: say the rule waits on that decision, link it and stop. A flag run re-checks the rule's evidence first and says when it has gone stale.
7. **Questions.** In an unattended run ask nothing: take the sales owner and the window from the request or the earlier PQL brief, use 5 as the minimum converted accounts per group, labelled "default, set your own" and "a CRM account at stage customer" as paid when none is given, and state each as an assumption. When the CRM's stage list has no product-qualified stage, keep the account's current stage in the payload, put "product-qualified" in `notes`, and say so; an unknown stage name never holds back or replaces the per-account `yes_no` decisions. Otherwise ask only what Quiver didn't answer: who in sales receives accounts, the window, and what counts as a paid account in the CRM. Confirm in one line: "The tracking plan defines First Value as the first successful deployment. Use that as the base signal?"

## Method

Load `references/method.md` for the rule structure, the lift calculation and the brief format.

1. **Define the rule (define mode).** Choose two to four signals from five families: fit (the account matches the audience), value (reached First Value), breadth (several people use it), depth (a paid-tier feature or a limit is used) and velocity (usage is rising against the previous window). A PQL needs fit and at least two usage signals.
2. **Test the rule on the workspace's own data.** With the `analytics` and `crm` adapters, compare accounts above and below each threshold on conversion to paid over the same period. Report counts and rates for both groups. Check the minimum before any lift: only when both groups have at least the minimum converted accounts, report the lift. If either group has fewer than the minimum converted accounts (the person sets it; ask if unset), the rule is marked "hypothesis, not validated", and step 9 creates the validation task in this run. A hypothesis carries no lift, ratio or "times" figure comparing the groups anywhere: not in the brief, the task, D1 or the final message, and not as a reason to adopt or reject it. Give the counts and say the sample is too small to compare. The minimum applies to every comparison, not only the final rule: a single signal, fit alone, or the rule with a signal added or dropped gets a lift only when both of its own groups meet the minimum, else counts only.
3. **Read accounts (flag mode).** Usage per account over the window and the account's CRM record: stage, owner, open deal, last contact. Read every stage the CRM lists, the paid stage included, and merge the reads into one candidate list keyed by CRM record id, falling back to domain when ids differ between reads; never match on name alone. Never fall back to a free-mail domain (gmail.com, outlook.com and the like): many unrelated accounts share it. An account with no CRM record id and a free-mail domain is not merged with anything; list it separately with its count. Accounts read is every account on that list, the paying ones included.
4. **Exclude.** Paying customers (an account at the paid stage or whose record carries a paid date, such as a first-paid date; each one any read returned is on the candidate list and counted here, so the paying count is 0 only when no account read is paying), accounts in an open deal, accounts the owner contacted inside the cool-down the person sets, accounts a person declined to hand over inside the window, and single-user accounts on free-mail domains unless the rule says otherwise. Report the counts by reason.
5. **Classify.** PQL (meets the rule), near (misses by one signal, with which and by how much) and no. Only PQLs are proposed. In flag mode, when zero accounts are PQLs after the exclusions, the output is exactly `pql: nothing new (threshold 1).` and nothing else: no artifact, no decision, no summary, no list of assumptions.
6. **Write a brief per PQL.** Who (account, size band, the roles of active users, the CRM record), what they did (numbers in plain words), what they are probably trying to do (labelled inferred, with the events behind it), why now (the velocity), what to avoid, and a first-conversation angle from `objections` and the audience entry. No usage content, no customer data, no names beyond the CRM record.
7. **Propose each hand-off.** One decision per account: "Hand <account> to <owner> as a product-qualified account?" On a yes, the `decisions` skill runs `upsert_company` through the `crm` adapter with the stage and the brief link in `notes`, exactly as the decision shows it. Nothing contacts the account.
8. **Check the rule's record.** In flag mode, read accounts handed over earlier: how many reached an opportunity, how many did not respond, how many were declined. Report precision. A rule with precision below what the person set goes back to define mode as a task.
9. **Score and save.** Fill `references/pql-brief-template.md`, score against the rubric and route by conventions section 6. Save the artifact first. Then, whenever the rule is marked "hypothesis, not validated", create the validation task before raising any decision:

   `create_task({ "title": "Validate PQL rule <rule id> once each group has <minimum> converted accounts", "description": "<rule id> is a hypothesis: <converted> of <accounts> that meet the rule converted, <converted> of <accounts> that do not; the minimum is <minimum> converted per group. Count converted accounts again. At the minimum, run the test in define mode and report the lift. Still under it, move this due date 30 days out. Brief: <artifact id>.", "priority": "medium", "due_date": "<run date plus 30 days, YYYY-MM-DD>" })`

   Too few converted accounts is the reason to create it, never a reason to wait. It needs no approval and does not depend on the answer to D1. Offering it, or naming it only in the brief, does not count. Work on the signals or on missing data is a separate task. When `list_tasks` shows this rule's validation task still open, keep that one and create no second. A silent flag run creates none.

## Output

- **Deliverable.** Follows `references/pql-brief-template.md`, every section in order and within its word range. Match the specificity of `references/example-tidewell.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "PQL brief: <audience> <YYYY-MM-DD>", skill_used: "artemis:pql", tags: ["artemis", "pql", "<audience slug>"])`. A rerun the same day calls `update_artifact`, except on an `approved` brief: an update keeps its status, so a changed rule would count as adopted without a yes. Save a new artifact instead. In flag mode, when no account meets the rule and no near miss crossed a threshold, no artifact is saved and the whole output is `pql: nothing new (threshold 1).` A rule marked "hypothesis, not validated" also becomes one validation task, created in the same run (Method step 9); the final message gives its title, due date and link.
- **Score.** Against the rubric, routed by conventions section 6. The result reaches sales and the CRM, so it always becomes decisions.
- **Ends with.** In define mode, D1: "Adopt this PQL rule as drafted?" as a `yes_no`, validated or not, with `artifact_id` set to the brief and always this action, with the saved brief's id filled in: `action: { "skill": "decisions", "params": { "mode": "set_status", "artifact_id": "<brief artifact id>", "status": "approved" } }`. Its `summary` says that a yes sets the brief to approved, which makes its rule the one flag runs use, and hands no account to sales. On a yes the `decisions` skill runs `update_artifact_status(artifact_id, "approved")`, then `complete_decision(id, result_url)` with the brief's URL, or `complete_decision(id, error)`. On a no the brief keeps its status and no flag run uses its rule. In flag mode, one `yes_no` per account, with `recommend`, `reason`, `score` (the rule's signals met out of the rule's total), `evidence_url` (the CRM record) and `action: { "skill": "decisions", "params": { "mode": "adapter", "adapter": "crm", "operation": "upsert_company", "payload": { "domain": "<account domain>", "name": "<account name>", "stage": "<PQL stage as the CRM spells it, else the account's current stage>", "source": "artemis:pql", "notes": "<brief artifact URL>" } } }`. The decision's `summary` shows the payload in full, per conventions section 9. They run only on a yes and end with `complete_decision(id, result_url | error)`.

## Pitfalls

- Claiming a lift from a handful of converted accounts. State the counts and mark the rule a hypothesis.
- Thresholds taken from a blog post rather than the workspace's own conversion data.
- Flagging accounts that sales is already talking to.
- A brief that lists page views. Sales needs what the account did and why now.
- Presenting inferences about intent as facts.
- Putting customer content or personal data in the brief.
- Treating a decline as noise. It goes back into the cool-down and the precision check.

## Related

- `artemis:tracking-plan`: defines the milestones the rule uses.
- `artemis:crm-sync`: keeps stage, source and usage fields current.
- `artemis:enrich`: adds company profile for the fit signal.
- `artemis:expansion-plays`: paying accounts ready for more.
- `artemis:churn-watch`: accounts going quiet.
- `artemis:sales-kit`: what sales uses once the conversation starts.
- `artemis:revops`: the vendored guidance on lead lifecycle and handoff.
