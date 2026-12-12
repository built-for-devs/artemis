---
name: crm-sync
description: "When the person wants signups and product usage in the CRM with a lifecycle stage and a source on every record, or wants a sync checked. Also use when they say 'sync signups to the CRM', 'put product usage in our CRM', 'why doesn't the CRM know who activated', 'source is blank on half our contacts', 'lifecycle stages in the CRM', or 'is the sync working'. For finding new prospects, see prospect-scan. For profiles of a signup, see enrich. For accounts ready for sales, see pql."
metadata:
  artemis-inputs: "audience, sync window"
  artemis-reads: "audience"
  artemis-pulls: "campaigns"
  artemis-writes: "artifact, task, run-state, decision"
  artemis-adapters: "crm, analytics"
  artemis-output-type: "crm-sync-report"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# CRM sync

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill runs on a schedule as well as on request. It follows the silent rule (conventions, section 7).

A CRM write can start the CRM's own automations, and those can email the people on the records. So a write happens without a decision only on a routine sync in a workspace whose person turned it on: `get_integrations(category: "crm")` returns `fields.auto_sync: "true"`, which only a person sets, in `/artemis:onboarding`. The first sync for a workspace, and any sync that trips the size guard, always ends in a `yes_no` decision showing the batch.

## Intake

1. **Context.** `get_context`, then read only the field in `artemis-reads`: the audience entry (or `icpDefinition`), to tell fitting signups from the rest.
2. **Memory.** `recall(query: "crm sync", scope: "me")` and `recall(query: "crm sync", scope: "workspace")` when the memory tools exist.
3. **Adapters.** Both are required. The `crm` adapter upserts contacts and companies and finds records. The `analytics` adapter reads events and usage. When either is missing, stop and say: "This step needs crm (Attio, HubSpot, Airtable, Folk or a Notion database) and analytics (PostHog, GA4 or Plausible). Connect them and run again." Stop means no further calls: that message is the whole output.
4. **Mapping.** `get_integrations(category: "crm")`. Read the CRM field mapping, the source-value mapping and `fields.auto_sync` from it. Check both before any later step. When the field mapping or the source-value mapping is missing or empty, even if the other is there, stop and say: "The CRM mapping isn't set. Run `/artemis:onboarding` to fill the integrations config, then run again." Stop means no further calls, no query and no decision: that message is the whole output. The skill never guesses a field name.
5. **Lists.** `list_campaigns` for the campaign slugs that appear in `utm_campaign`. `list_artifacts(type: "other")` filtered to the tag `tracking-plan` for the milestone definitions; `get_artifact` on the latest.
6. **Rubric.** Look up the workspace rubric for `crm-sync-report` (conventions, section 5). When there is none, offer the shipped one in `references/crm-sync-rubric.md`.
7. **Questions.** Ask only what Quiver didn't answer: the signup and milestone event names if there is no tracking plan, and the quiet window. Confirm what the plan says in one line.

## Method

Load `references/method.md` for the stage rules, the owned fields, the matching rules and the change-set format.

**A question about the sync.** When the person asks why CRM data is wrong or missing ("why is source blank"), answer it instead of syncing. After the Intake, do these in order:

a. Read the CRM records and the first-touch values (method step 4), and compare each value with the source-value mapping.
b. Count the blank records by first-touch value, and mark each value mapped or unmapped.
c. When any value is unmapped, call `create_task`: "Add CRM source values for <value>, <value>", with the counts in the description and a due date within seven days. The task needs no approval, so create it in this run; never offer it, and never only point to onboarding. Don't suggest a CRM value as if it were set: the person who owns the CRM picks it.
d. Reply with the cause, a table of value, blank records and mapped or unmapped, and the task's link. Write nothing to the CRM and save no report.

1. **Set the window.** It ends now and starts at the first of these that exists: the dates the person gave; `last_seen_at` from `last_seen("crm-sync")`; the date of the latest `CRM sync:` artifact (an empty `last_seen` does not mean no sync ran); for a first sync, the last 28 days, and the summary then says that older signups were not read. Never read further back than the start when counting new signups and stage changes. When the events below show no new signup and no stage change, stop there with the silent line (Output, "Becomes"): no artifact, no task, no decision, nothing else in the message. Read what changed since through the `analytics` adapter, one `query_events` call per event in the tracking plan (the signup event, each milestone event, the usage event) with `interval: "day"` and `breakdown: "email"`: each row's `breakdown` is one person's email, `period` the day and `events` the count.
2. **Compute stages.** One lifecycle stage per person and per account from the milestones in the tracking plan: signed up, activated, adopted, expanding, quiet. Stages only move down into quiet. Customer and qualified stages belong to billing and to `artemis:pql`; this skill never sets them.
3. **Match records.** By email, then by the account identifier stored on the CRM record, then company by domain. Free-mail domains create a contact with no company. A match that returns more than one record is ambiguous: it is listed and not written.
4. **Map the source.** First-touch UTM source per person comes from `query_events` on the signup event with `breakdown: "email"` and `filters: [{ "property": "utm_source", "op": "eq", "value": "<source>" }]`, one call per source value; the emails returned have that source. It maps to the CRM's source values through the mapping. A value with no mapping is written as `unmapped:<value>` and listed, and a task asks for the mapping.
5. **Build the change set.** For each record, only the fields in the owned list. A non-empty field outside the owned list is never touched. Nothing is deleted. Field values come from the analytics read; no event payload is copied, only the milestone dates, the counts and the last-active date.
6. **Check the guards and choose the path.** The size guard trips when the change set would update more than 25 percent of existing CRM contacts or more than 500 records. The sync is a first sync only when both hold: `last_seen("crm-sync")` returns no `last_key` (or the run-state tools do not exist), and `list_artifacts(type: "other")` shows no earlier artifact titled `CRM sync:`. Either one present means an earlier sync ran.
   - Write now only when all three hold: `fields.auto_sync` is `"true"`, this is not a first sync, and the size guard did not trip.
   - Otherwise write nothing. Split the change set into batches by serialized size, not by a fixed count: add records to a batch while its `summary` stays under 9,000 characters and its `action.params` under 14 KB (and the whole serialized `action` under 9,000 characters, conventions section 9). That is about 20 to 25 records. Raise one `yes_no` decision per batch, as many as the change set needs, each with its own `idempotency_key` (`crm-sync:<artifact id>:batch-<n>`): "Write these <n> contacts to <CRM tool> (batch <n> of <total>)? CRM automations on stage or source changes may email them." The summary shows that batch in full (every record's match key and every field set), the counts by stage change, and why a decision was needed (first sync, size guard, or `auto_sync` off). The action is `{ "skill": "decisions", "params": { "mode": "adapter", "adapter": "crm", "operation": "upsert_contact", "payload": [ <one upsert_contact input per record> ], "seen": { "source": "crm-sync", "keys": [ <one key per record, in payload order> ] } } }` (conventions section 9). Every batch decision carries `seen`. A record's key is its `email_hash` when the session can run code to compute it; otherwise it is `<window end YYYY-MM-DD>:<position in the change set>`, such as `2026-11-27:1`, which records that a sync ran and does not identify a person. Never make up a hash and never leave `seen` off. Recommend no when the size guard tripped and the cause is unexplained.
7. **Write.** On the auto-sync path only: upsert through the `crm` adapter in batches. Retry a failing batch twice, then record it as an exception. After each successful batch, `mark_seen("crm-sync", <each written record's key, as in step 6>)` when the run-state tools exist. On the decision path the `decisions` skill writes on a yes and then calls `mark_seen("crm-sync", <the keys in params.seen for the records it wrote>)`, so the next run's `last_seen` is not empty and the run is no longer a first sync.
8. **Report.** Counts that reconcile (read equals created plus updated plus unchanged plus skipped plus ambiguous plus errors), stage changes, source attribution, exceptions, field writes, guards. List record ids, never emails or names. Every exception row, in every class (unmapped source, source not read, skipped and ambiguous included), names each of its records: the CRM record id, or, for a contact that is not in the CRM yet, `<window end YYYY-MM-DD>:<position in the change set>`, marked "new" (never the email hash). Never "2 new signups" or a source value in place of the ids.
9. **Route.** Each exception class becomes one `create_task` (unmapped source, ambiguous match, failed batch). Nothing else is created.
10. **Score and save.** Fill `references/crm-sync-template.md`. Score against the rubric by listing every dimension with its 0 to 5 score and one reason, then the sure-yes and sure-no check result, then the total and the shape paragraph, in the report's score section.

## Output

- **Deliverable.** Follows `references/crm-sync-template.md`, every section in order and within its word range. Match the specificity of `references/example-ketchbrook.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "CRM sync: <YYYY-MM-DD>", skill_used: "artemis:crm-sync", tags: ["artemis", "crm-sync", "<audience slug>"])`. A rerun the same day calls `update_artifact`. When there is nothing above the threshold, no artifact is saved: the whole output is `crm-sync: nothing new (threshold 1).`, where the threshold is one new signup or one stage change.
- **Score.** Against the rubric, routed by conventions section 6. On the auto-sync path a score below the high line is shown at the top of the report and becomes a task for the person who owns the CRM: `create_task` "Fix crm-sync: <biggest reason>".
- **Ends with.** On the decision path: the artifact link, the coverage line, the score, then the batch `yes_no` decisions (one per size-limited batch), each carried out with `mode: "adapter"`, recording its keys through `params.seen`, and completed with `complete_decision(id, result_url | error)`. On the auto-sync path: the artifact link, the coverage line and the score, with no Decisions block. The decision payload carries each contact's email as the CRM match key; the report artifact still lists record ids only.

## Pitfalls

- Writing a CRM field the mapping does not name.
- Overwriting what a salesperson typed.
- Setting a customer stage from usage. Billing owns it.
- Copying event payloads, emails from properties or code into the CRM.
- Counting a run as a success when the batches failed. The counts must reconcile.
- Treating a free-mail domain as a company.
- Writing on a first sync, a tripped size guard, or a workspace without `auto_sync: "true"`, without a decision answered yes.
- Setting `auto_sync` from a skill. Only a person sets it, in onboarding.

## Related

- `artemis:tracking-plan`: defines the milestones the stages use.
- `artemis:enrich`: adds company and role to a new contact.
- `artemis:prospect-scan`: adds teams that have not signed up.
- `artemis:pql`: decides which accounts go to sales.
- `artemis:onboarding`: fills the integrations config.
- `artemis:churn-watch`: reads the quiet stage.
