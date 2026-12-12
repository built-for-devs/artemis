# Method detail

## Dates

| Period | Covers | Example, run on 2026-12-08 | Prior |
|---|---|---|---|
| `weekly` | Monday to Sunday | 2026-11-30 to 2026-12-06 | 2026-11-23 to 2026-11-29 |
| `monthly` | calendar month | 2026-11-01 to 2026-11-30 | 2026-10-01 to 2026-10-31 |
| `quarterly` | calendar quarter | 2026-07-01 to 2026-09-30 | 2026-04-01 to 2026-06-30 |

- Both ends are included. Use the analytics tool's own time zone for days, and the same one for every number.
- A running period, when asked for, ends on the last full day. Its prior is the same number of days from the start of the period before. Say both ranges in the summary.
- `captured_at` is when the numbers were read. A normal run leaves it out. A past period added on request uses the day after it ended at 12:00 UTC: October 2026 gets `2026-11-01T12:00:00Z`. Quiver keeps one snapshot per period type and UTC day, and this gives each past period its own.

## Who made a snapshot

`list_gtm_snapshots` and `get_gtm_snapshot` return `saved_by` and `run_id`. A run made it only when one of these holds:

1. `saved_by` starts with `agent:`. Only an agent key saves that way.
2. `run_id` is set, and `list_runs(job: "scorecard-snapshot", limit: 200)` has that run with `host` `scheduled` or `runner`. If it isn't there, look once without `job`.

A `run_id` alone proves nothing: a person who runs this skill in Claude gets one too, with `host` `claude-app`. Anything else counts as a person's: no `run_id`, a run that isn't listed, no `host`, or no `list_runs` in the session.

## What each number counts

These are defaults to show at setup. The company's answer, once saved, wins. Every section that is on needs every number in its table, except the four optional ones in `revenue`.

### revenue

| Number | Default definition | Where |
|---|---|---|
| `totalRevenue` | Monthly recurring revenue on the last day of the period, before tax | a billing or finance tool |

It is the whole company's. It needs `currency` and `definition`. Never add influenced revenue to it: those deals are already in it. Other common choices: cash received in the period, or the value of deals won. Show which one it is. Recurring revenue is a number for one day: it is found only when the tool gives it for that date or has a dated history. Else it is missing: "Stripe only gives today's recurring revenue". The same goes for `prior` (leave it out) and for past periods. Don't work back from today's value. If the money is in several currencies and the tool gives no converted total, it is missing.

Four more are optional. Send one when the company turned it on at setup or the last snapshot has it. A run never adds one by itself.

| Number | Default definition | Where |
|---|---|---|
| `newRevenue` | monthly recurring revenue from customers whose first paid subscription started in the period | a billing tool's report of recurring revenue changes |
| `expansionRevenue` | monthly recurring revenue that existing customers added in the period (upgrades, seats) | the same report |
| `churnedRevenue` | monthly recurring revenue lost in the period to cancellations and downgrades | the same report |
| `acquisitionCost` | all sales and marketing spend in the period, divided by the customers who first paid in it; say which costs count | a finance tool for the spend, billing for the customers |

- Each needs `currency` and `definition`. The one-currency rule above holds for each.
- New, expansion and churned revenue count the same kind of money as `totalRevenue`. When that isn't recurring revenue, define them in its terms at setup, or leave them off.
- **Read them, never work them out from totals.** The difference between two months is new, expansion and churn together. Without a report for these dates each one is missing: "Stripe gives no report of recurring revenue changes".
- `churnedRevenue` is 0 or more. A report that shows -3,000 is saved as 3000.
- `acquisitionCost` is found only when every cost the definition names was read for the whole period. Ad spend alone isn't all sales and marketing spend. No new customers makes it missing, not 0: "No customer started in the period".

### journey

Use the stages, the milestone events and the Adoption threshold from `artemis:journey-metrics` (its `references/method.md`, "Milestone candidates"). The tracking plan wins there and here. Do not redefine a stage. Three things differ:

- **Period, not cohort.** Count the distinct developers who reached the stage's milestone inside the dates. There is no conversion window.
- **People, not accounts or sessions.** `journey-metrics` may use accounts, and it counts Discovery in sessions. Here every stage is people. For Discovery, count distinct visitors and say "visitors" in the definition.
- **Minutes, not days.** `timeToFirstValue` is the median from the First Impression milestone to the First Value milestone, for developers who reached First Value in the period. 1 day is 1,440 minutes.

The fields are `discovery`, `firstImpression`, `onboardingSetup`, `firstValue`, `adoption`, `expansion`, `advocacy` and `timeToFirstValue`. A stage with no event is missing with "No event for this stage". Never fill it from the stage before.

### product

| Number | Default definition | Where |
|---|---|---|
| `activeDevelopers` | distinct people who did the core job in the period | `analytics`: `query_events`, `total_users` |
| `newDevelopers` | distinct people who signed up in the period | `analytics`: `query_events`, `total_users` |
| `usagePerDeveloper` | core-job events divided by active developers, with `unit`, e.g. "jobs run per month", and the same unit at the end of the definition | `analytics`: `total_events` / `total_users` |
| `developersInProduction` | distinct people with a production event in the period | `analytics`: `query_events` with a filter |
| `retention` | share of the prior period's active developers who were active again in this one, 0 to 100 | an analytics query tool or a warehouse |

Don't add up daily or weekly users: the same person is in several days. Read the distinct count for the whole range.

### marketing

| Number | Default definition | Where |
|---|---|---|
| `websiteVisitors` | distinct visitors to the website in the period; say which sites count | `analytics`: `query_events` on the page view event, `total_users` |
| `signups` | distinct people who signed up in the period | `analytics`: `query_events`, `total_users` |
| `searchClicks` | clicks from Google search to the site in the period | `search-console`: `get_pages`, all rows added up |
| `aiVisibility` | share of AI answers that name the product, in the last run of each prompt set in the period, 0 to 100 | Quiver: `get_visibility_history` |
| `contentFirstValue` | distinct people who reached First Value in the period and used content before it; say what counts as content | an analytics query tool or a warehouse |

- **`signups`** uses the same event as `newDevelopers` when both are on, so the two agree. `byChannel` is optional: at most 20 rows of where signups came from, with `query_events` and a `breakdown` on the property that records it. Say in the definition which property that is and whether it is the first or the last touch. `source` is still the tool.
  - Write the channel names yourself, in plain words ("Docs", "Search"; any search engine's referrals are "Search"), and add up rows that mean the same. A site, campaign or referrer that names a customer or a person goes in "Other sites".
  - Leave out signups with no channel. The page shows them as "Not broken down". Never spread them over the others.
  - If the rows add up to more than `signups`, people are counted in several channels: leave `byChannel` out and say so in the summary.
- **`searchClicks`**: call `get_pages` with `limit: 1000`. Found only when fewer than 1,000 rows come back. Never add up `get_queries`: Google leaves rare searches out. Search Console is also a few days behind. Call `get_pages` for the last day of the period alone; with no rows, or when the adapter reports a `first_incomplete_date` inside the period, the number is missing: "Search Console isn't complete for the last day of the period yet". A later run can fill it. Leave `prior` out when the prior period returns 1,000 rows.
- **`aiVisibility`**: for each set in `aiVisibility.sets`, call `get_visibility_history(set, runs: 100)` and take the last run whose `started_at` is in the period. Add up `named_in.total.named` over the sets, divide by the sum of `named_in.total.of`, times 100. It isn't `score` or `share_of_voice`.
  - No prompt sets, or no answers in those runs, makes the number missing. So does a set with no run in the period: "No AI visibility run in November for 1 of 2 prompt sets". Never use a run from other dates, and never start one: it can cost money.
  - Leave `prior` out when the prior period's runs cover other sets or other `engines`.
- **`contentFirstValue`** says that people used content first, not that content caused it. Don't write "because of" or "driven by".

### devrel

| Number | Default definition | Where |
|---|---|---|
| `revenueInfluenced` | amount of the deals won in the period that match the attribution rule | a tool that reads deals, plus the touches |
| `activeMembers` | distinct people who posted in the period, team left out; say whether thread replies count | `community`: `read_channels`, distinct `author_id` by `created_at` |
| `answeredWithin24h` | share of the period's questions with a first reply within 24 hours | Discourse: `read_channels`; else a tool that reads replies |
| `answeredByCommunity` | share of answered questions whose first reply came from someone outside the team | the same, and the team list |
| `feedbackSubmitted` | feedback records created in the period | Quiver feedback records, else a tracker query |
| `feedbackShipped` | feedback items whose fix was released in the period | Quiver `feedback-close` artifacts, else a tracker query |

- `members_active` has a start date and no end date, so it can't count a finished period. Use `read_channels` and keep the messages inside the dates.
- Quiver feedback records are `list_research_entries(product_signal: true)` rows whose `productNote` starts with `feedback;`, read in full as conventions section 13 says.
- **`revenueInfluenced`** needs `currency`, `attributionRule` and `dealCount`. The attribution rule holds the whole rule, with what counts as DevRel work. Match people to deals with the join rules in `artemis:revenue-influence` (its `references/method.md`), but not its coverage threshold.
- **Every won deal has to be checked.** List all deals won in the period (not those created in it). A deal is checked when its contacts or account could be looked up in every source of DevRel touches the rule names, whether or not a touch was found. Found only when all were checked, and then 0 is a real 0. Otherwise it is missing, and the reason starts with both counts: "<n> of <m> won deals could be checked for DevRel work", where `<n>` is the deals that could be checked. Why the others couldn't comes after it, never instead of it. The same holds for `prior`: leave it out when the prior period's won deals couldn't all be checked. No won deals at all is a real 0 from 0 deals.
- **One currency.** When the won deals that count are in several currencies, it is missing unless the source gives a converted total: "The deals are in USD and EUR, and HubSpot gives no converted total". Never convert or add them yourself.
- The `crm` adapters read contacts and companies, not deals. Deals need the CRM's own read tool. Without one this number is missing: "The CRM connection can't read deals".
- `byTouchpoint` is optional: the kind of work ("Workshops"), never a person, an account or a deal. Each deal is in one row, its first touch, so the rows never add up to more than `value`.
- `topContent` and `shippedFeedbackItems` are optional lists of at most 10. Send them when the company asked for them at setup or the last snapshot has them, and read them again each time. Leave the list out when it can't be read, and say so in the summary when the last snapshot had it. Cut the query string and the fragment (`?` or `#` and all after it) from each link. A title that names a customer or a person is left out.

### sales

| Number | Default definition | Where |
|---|---|---|
| `accountsWithSignals` | distinct accounts that showed the signal the company chose in the period, e.g. 3 or more active developers | an analytics query tool or a warehouse that counts accounts |
| `pipeline` | amount of the deals opened on or before the last day of the period and not closed by then, at the amounts the CRM shows when read | a tool that reads deals |
| `winRate` | deals won in the period, divided by deals won or lost in it, 0 to 100 | the same |
| `timeToClose` | median days from a deal's open date to its won date, for deals won in the period | the same |

- **`accountsWithSignals`** needs a rule someone else could count: the event, how often and in what time. Ask for it at setup. "Looks interested" is not a rule, and a lead score counts only with its threshold. A score is also a number for one day: without a dated history of scores it is missing. Count accounts, not people. Say "showed buying signals", never "is ready to buy".
- **`pipeline`** is a number for one day. Today's open deals are not last month's. Take every deal with an open date on or before the last day, and leave out those won or lost on or before it. A deal closed after that day was still open, so it counts. On an open deal the close date is only expected: ignore it. If the tool can't list closed deals or their dates, the number is missing: "The CRM only gives the deals that are open today".
  - The CRM shows amounts as they are now, not as they were. So the definition always says "at the amounts when read", and this works only for the last finished period. Take `prior` from the earlier snapshot (exactly the prior dates, same definition), else leave it out. For an older period the number is missing unless the CRM has a history of amounts.
- It needs `currency` and `definition`, and the one-currency rule in `devrel` holds. Deals without an amount add nothing: say so in the definition, and how many there are in the summary.
- **`winRate`** is won divided by won plus lost, times 100 (9 won and 27 lost is 9 / 36 = 25), never won divided by lost. **`winRate`** and **`timeToClose`** go by the date a deal was won or lost, not the date it opened. With no closed deals the win rate is missing ("No deals closed in the period"), and with none won so is the time to close. They are days here, not minutes.
- Read every deal, all pages. Use the same list of won deals as `revenueInfluenced` when both are on.

## What the adapters can't count

These need another read-only tool, named in the definition. With none, the number is missing. Never use the nearest number the adapter does give.

| Needed | Why the adapter isn't enough |
|---|---|
| Revenue, deals | There is no billing adapter, and the `crm` adapters don't read deals |
| What customers added, dropped or cost | There is no billing or finance adapter |
| Accounts with a signal | `query_events` counts people and events, not accounts |
| Retention, median time between two events | `analytics` has no operation for them |
| The first time someone did an event | `query_events` counts everyone who did it in the dates, first time or not. It is right for events that happen once, such as signup |
| An event on 3 different days (Adoption) | `query_events` doesn't count days per person |
| Content used before First Value | `funnel` follows people from the first step, not those who reached First Value in the dates |
| All clicks from search on a site with 1,000 or more pages in search | `get_pages` returns at most 1,000 rows |
| Staff left out | Only when an event property marks staff, with a `filters` entry. Otherwise offer a definition that counts everyone and says so |
| First reply time, who replied first | On Discord and Slack, `read_channels` gives a thread's first message and a reply count, not the replies. Discourse gives every post with its topic, author and time, so it works there |
| People who only reply in threads | The same limit. On Discord and Slack define `activeMembers` as people who posted in the channels, "thread replies not counted" |
| Tracker items by date | `tracker` has no dated counts |

Settle this at setup, so that a number isn't defined in a way no connected tool can read.

## The setup question

For a first run with nobody there, when no snapshot of this period type exists. Quiver refuses a question over 500 characters, and a `summary` or a serialized `action` over 10,000. Stay under 9,000 for both.

- `create_decision(type: "answer", skill: "artemis:scorecard-snapshot", idempotency_key: "scorecard-snapshot:setup:<period>:v<n>")`. Quiver returns the old decision for a key it has seen, whatever its answer, so `<n>` goes up only when the setup changes:
  - Find the last setup question for this period in `list_decisions` (`pending`, `answered`, `done`, each with `limit: 200`). None: `v1`.
  - Start the new draft from its lines, word for word. Change a line only when a fact changed: a section on or off, a source, the event or field counted, a target, a money rule, or something the answer asked for. Other wording is not a change.
  - No line changed: don't ask again. A line changed: its version plus 1, and say in `reason` what changed.
- `question`: "Is this setup for the <period> scorecard right? Answer yes, or say what to change."
- `summary`: the whole setup. The page shows it as plain text, so write one line per number, not a Markdown table: `revenue.totalRevenue | <definition> | <source> | target: <n or none>`. First a line with the version ("Setup version 1"), the period, the sections that are on and the currency. Every number of every section that is on has a line with all four parts, also one that will be missing: the reason goes after the source and never replaces the definition or the source. For example `devrel.activeMembers | Distinct people who posted in the period, team left out | community tool, not connected: missing until one is | target: none`. Read the lines back before the call: each has three `|`. An optional revenue number has one only when it is proposed, and the line says "optional". Then each money rule whose section is on, in full, with what counts as DevRel work and which deals are added up. Last: "Everyone in the workspace can see the snapshot, revenue included."
- `action`: `{ "skill": "scorecard-snapshot", "params": { "period": "<period>", "setup": "<the summary's text, word for word>" } }`. The agent hands `params` and the answer to the next run, and not the summary.
- Keep each drafted definition under 150 characters. All 33 numbers then fit. If it is still too long, shorten definitions. Never leave a number out or write "as discussed".

The next run uses these lines as they are, plus only what the answer changes.

## Reading rules

1. **Two reads per number**: the period and the prior period, with the same definition.
2. **Read all of it.** Follow `next_cursor` to the end. When a list comes back exactly as long as the limit, read on or raise the limit. If it can't be finished, the number is missing: "The tool returned only the first 1,000 threads".
3. **Is 0 real?** It is when the tool answered for the whole range and the event or record type is known to exist: it has a count in the prior period or in the last 90 days. An event that was never recorded is missing: "`teammate_invited` has never been recorded".
4. **Shares of nothing.** No questions asked means the share answered is missing ("No questions were asked"), not 0 and not 100.
5. **Units.** Adapters return rates from 0 to 1: multiply by 100. Minutes for time to first value, days for time to close, whole people and accounts, full currency units (not cents or thousands).
6. **Failures.** Retry a failed call at most twice. On 401 or 403 don't retry: "PostHog refused the connection; reconnect it".
7. **Changed definition.** Read the prior period again with the new definition. If that isn't possible, leave `prior` out. Say in the summary that earlier snapshots count something else.
8. **Handle records in passing.** Matching deals and people means looking at records. Keep only the totals.

## Reasons that help

A reason is one plain sentence of at most 300 characters. It says what is in the way, and what would fix it when there is one thing to do.

| Instead of | Write |
|---|---|
| "N/A" | "No billing tool is connected" |
| the tool's own error text | "PostHog refused the connection; reconnect it" |
| "Not enough data" | "No event for this stage in the tracking plan" |
| "Some won deals have no account, so they could not be checked" | "7 of 9 won deals could be checked for DevRel work; the others have no account in the CRM" |

## The save

The call for a monthly run with only two sections on:

```json
{
  "period": "monthly",
  "period_start": "2026-11-01",
  "period_end": "2026-11-30",
  "sections": {
    "product": {
      "activeDevelopers": { "status": "found", "value": 1840, "prior": 1712, "target": 2000, "source": "PostHog", "definition": "Distinct people with job_completed in the period, from PostHog, staff excluded" },
      "newDevelopers": { "status": "found", "value": 0, "prior": 12, "source": "PostHog", "definition": "Distinct people with signup_completed in the period, from PostHog" },
      "usagePerDeveloper": { "status": "found", "value": 212.4, "prior": 205.1, "unit": "jobs run per month", "source": "PostHog", "definition": "job_completed events divided by distinct people with one, from PostHog, in jobs run per month" },
      "developersInProduction": { "status": "missing", "reason": "PostHog has never recorded production_deployed", "target": 400, "definition": "Distinct people with production_deployed in the period, from PostHog" },
      "retention": { "status": "missing", "reason": "No connected tool can compare two months of users", "definition": "Share of last month's active developers who were active again, from the warehouse" }
    },
    "revenue": {
      "totalRevenue": { "status": "missing", "reason": "Stripe did not answer after three tries", "target": 90000, "currency": "USD", "definition": "Monthly recurring revenue on the last day of the period, before tax, from Stripe" }
    }
  }
}
```

- `found` takes `value` and `source`, and can have `prior`, `target` and `definition`. `missing` takes `reason`, and can have `target` and `definition`. It never has `value`, `prior` or `source`.
- Found numbers that need more: `pipeline` and every number in `revenue` need `currency` and `definition`; `revenueInfluenced` needs `currency`, `attributionRule` and `dealCount`. `usagePerDeveloper` needs `unit`. Quiver doesn't require the other definitions, but always send them: the next run depends on them.
- A missing `usagePerDeveloper` can't have `unit`. Its definition ends with the unit; read it back from there when the number is found again.
- A missing money number keeps its `currency`. With a target it must have one.
- Leave a section out to turn it off. Never send an empty one.
- Fields that aren't listed are refused, and so is text with an email address or a line break.

## The change that matters most

Pick one, by this order:

1. Take the found numbers that have a `prior`, without `revenueInfluenced`: it belongs in the DevRel line only. Leave out counts whose prior is under 30: they jump by chance.
2. Work out the change as a share of the prior. For percentages use points instead, and count 10 points like 10%.
3. Take the largest, up or down.

State the number, the change in percent (or points), the prior and the value now. Don't give a cause. With nothing to compare, write "Nothing to compare yet: this is the first snapshot" or why.
