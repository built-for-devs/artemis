---
name: revenue-influence
description: "When the person wants to know which content and which feedback touched pipeline and revenue. Also use when they say 'content attribution', 'which posts drive pipeline', 'did shipping that feature close deals', 'marketing influence on revenue', 'feedback to revenue', or, casually, 'is the blog actually making us money'. For defining events and UTMs, see tracking-plan. For choosing an attribution model for the business, see attribution."
metadata:
  artemis-inputs: "period (default last 90 days), models to show (default first touch, last touch, any touch)"
  artemis-reads: "voice"
  artemis-pulls: "content, campaigns, feedback, research, metrics"
  artemis-writes: "artifact, metric-snapshot"
  artemis-adapters: "analytics, crm"
  artemis-output-type: "revenue-influence"
  artemis-public: "false"
  artemis-decision: "none"
---

# Revenue influence

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill joins three records: what contacts read and did (analytics), what opportunities exist and what they are worth (CRM), and what the team published and shipped (Quiver content and feedback). It reports which content and which shipped feedback was associated with pipeline and revenue. It reports association. It does not claim that content caused a deal.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `brandVoice` and `wordsToAvoid`. If context has an `audiences` map, group results by audience when the CRM carries one.
2. **Lists.** `list_content` for published pieces with their URLs and types; `get_content_metrics` for per-piece numbers already logged; `list_campaigns`; `get_close_the_loop_queue` for live artifacts that have no results logged (each row: `artifact_id`, `title`, `type`, `campaign_name`, `due_date`, `days_overdue`), which the report names as a coverage gap; `list_research_entries(product_signal: true, limit: 200)` (paged as conventions section 13 says: repeat with `limit` doubled while a call returns exactly `limit` rows) for feedback records, keeping those whose `productNote` line (defined in `feedback-capture`, `references/method.md`) reads `status: closed` with a ticket URL; `list_artifacts` tagged `feedback-close` for which of those tickets shipped, in which release and on which date (a closed record can also be a decline); `list_research_entries` filtered to titles starting `Win-loss: lost` for lost deals; `get_metrics(source: "crm")` for earlier readings.
3. **Adapters.** The workspace's `analytics` adapter: page results by UTM and events by identified contact. The workspace's `crm` adapter: list opportunities by stage, find company and contact. Field mappings (source, amount, partner, audience) come from the workspace's `integrations` config. If either adapter is missing, stop at step 1 of the method with: "This step needs analytics (PostHog, GA4 or Plausible) and crm (Attio, HubSpot, Airtable, Folk or a Notion database). Connect them and run again." Never estimate pipeline or revenue.
4. **Memory.** `recall(query: <the task>, scope: "me")` and `recall(query: <the task>, scope: "workspace")` when the memory tools exist.
5. **Rubric.** `get_rubric(output_type: "revenue-influence")`; else offer `references/revenue-influence-rubric.md` (conventions, section 5).
6. **Questions.** Ask only what the CRM and analytics do not answer: which CRM field holds the opportunity amount, which holds source, and the currency. Confirm the period and models in one line.

## Method

Load `references/method.md` for the join rules, the three models and the coverage thresholds.

1. **Measure coverage first.** From the CRM: opportunities created in the period; the share with a recorded source; the share with a contact matched to analytics. Match by looking up each opportunity's contact on its own, by email or user id first, with the `query_events` call under "Look up each contact" in `references/method.md`; the company domain is only the fallback. If matched coverage is under the threshold in `references/method.md`, the content section shows the three views as counts of matched opportunities, with every amount withheld. A total the person asks for is still answered from the recorded reading (step 10). Then name what would raise coverage: store the contact's email or user id on the CRM contact, and record the source when an opportunity is created.
2. **Map pages to content.** Match page URLs from analytics to `list_content` records. Pages with no Quiver record are grouped by path section (docs, pricing, comparison) and labelled "no content record".
3. **Build the touch history.** From the same lookups: for each matched contact, the content they viewed before their opportunity's creation date, in date order.
4. **Compute three views** per content item: first touch (the item that first brought the contact), last touch (the last item before opportunity creation), any touch (the contact viewed it before creation). Show each separately. Never add across views or across items: the same opportunity appears under every item it touched, so item totals overlap.
5. **Add the channel view.** First-touch opportunities, pipeline and won by source and medium, including "no source recorded" as its own row.
6. **Join feedback to revenue.** For each problem slug whose records are `status: closed` and whose ticket the `feedback-close` artifacts show as shipped (declines are left out): the accounts that asked (each row's `contactCompany` matched to a CRM company; a record with none counts as "no account on record"), the release date from the close-out as the ship date, their opportunities open at the ship date, and what became of them since: won, lost, still open, with amounts. Add counts of lost deals in `Win-loss: lost` research entries that name the same problem. State this as association with ship dates.
7. **State the limits.** Unmatched opportunities, live artifacts from `get_close_the_loop_queue` with no results logged (counted and listed by title, since their numbers are missing from the content views), opportunities still open, the median sales cycle for won deals, groups too small to compare, content with no record. Each is a number or a count.
8. **Record readings.** `record_metrics(rows)` with the readings in `references/method.md`.
9. **Score.**
10. **Before you finish.** Check each line, and fix the missing one: coverage (source share, matched count, unmatched count) is stated before any total; a matched count of 0 comes from a lookup of every contact email or user id on record, not from domain lookups alone; first, last and any touch each have their own column, with the overlap line under the table; when coverage is under the threshold, no content amounts computed in this run appear; when a total is asked for, whatever the coverage, call `get_metrics(source: "crm")` and print this line in the final message, directly after the coverage figures: "Total with each opportunity counted once: <currency> <value> (`pipeline_touched_by_content_90d`, recorded <date>). Per-post amounts overlap, so they are not added." Under the threshold, add: "This run did not recompute it: matched coverage is <x>%, under the <y>% threshold, so the recorded total may cover a different period or share of deals." With no recorded reading, say none is recorded and what would produce one; the channel table has a "no source recorded" row; the wording is association only.

## Output

- **Deliverable.** Follows `references/revenue-influence-template.md`, every section in order and within its word range. Match the specificity of `references/example-ostler.md`, not its lengths, figures or channels.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Revenue influence: <period start> to <period end>", skill_used: "artemis:revenue-influence", tags: ["artemis", "revenue-influence"])`. A same-day rerun uses `update_artifact`. Readings also go to `record_metrics`.
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** No decision. If the redraft still scores below the low line, one `answer` decision with the score and the biggest reason, per conventions section 6. The run ends with the artifact link, the coverage line and the score. The final message opens with coverage, before any opportunity count or amount: "Coverage: <x>% of opportunities have a recorded source and <y>% match an analytics contact (<n> do not)." The answer comes straight after it.

## Pitfalls

- Summing pipeline across content items. Items overlap; the report says so.
- Saying content or a channel "drives", "drove" or "caused" sign-ups or revenue, or "most" without the share. Write "23 of 57 opportunities have organic search as their recorded source".
- Computing totals when matched coverage is low, or withholding the recorded once-per-opportunity figure when the person asks for a total.
- Crediting a shipped feature with a deal that was already won before it shipped.
- Reading `get_close_the_loop_queue` as shipped feedback. It lists live artifacts with no results logged; shipped feedback comes from feedback records and `feedback-close` artifacts.
- Counting opportunities created after the period in the content views.
- Leaving "no source recorded" out of the channel table.

## Related

- `artemis:tracking-plan`: UTMs, events and identity that make the join possible.
- `artemis:attribution`: choosing a model for the business.
- `artemis:content-performance`: per-piece and per-channel results.
- `artemis:feedback-close`: verifies shipped fixes, closes feedback records and records the release in its artifact.
- `artemis:leadership-report`: reports this skill's figures in business terms.
- `artemis:partner-program` and `artemis:co-sell`: define the partner measures this skill reports.
