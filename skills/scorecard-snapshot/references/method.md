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

## What each number counts

These are defaults to show at setup. The company's answer, once saved, wins. Every section that is on needs every number in its table.

### revenue

| Number | Default definition | Where |
|---|---|---|
| `totalRevenue` | Monthly recurring revenue on the last day of the period, before tax | a billing or finance tool |

It is the whole company's. It needs `currency` and `definition`. Other common choices: cash received in the period, or the value of deals won. Show which one it is. If the money is in several currencies and the tool gives no converted total, it is missing.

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
| `usagePerDeveloper` | core-job events divided by active developers, with `unit`, e.g. "jobs run per month" | `analytics`: `total_events` / `total_users` |
| `developersInProduction` | distinct people with a production event in the period | `analytics`: `query_events` with a filter |
| `retention` | share of the prior period's active developers who were active again in this one, 0 to 100 | an analytics query tool or a warehouse |

Don't add up daily or weekly users: the same person is in several days. Read the distinct count for the whole range.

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
- **`revenueInfluenced`** needs `currency`, `attributionRule` and `dealCount`. The attribution rule holds the whole rule, with what counts as DevRel work. Match people to deals with the join rules and the coverage threshold in `artemis:revenue-influence` (its `references/method.md`). Below that threshold it is missing: "Only 3 in 10 deals could be matched to what people read".
- The `crm` adapters read contacts and companies, not deals. Deals need the CRM's own read tool. Without one this number is missing: "The CRM connection can't read deals".
- `byTouchpoint` is optional: the kind of work ("Workshops"), never a person, an account or a deal. Each deal is in one row, its first touch, so the rows never add up to more than `value`.
- `topContent` and `shippedFeedbackItems` are optional lists of at most 10. Send them when the company asked for them at setup or the last snapshot has them, and read them again each time. Leave the list out when it can't be read. A title that names a customer or a person is left out.

## What the adapters can't count

These need another read-only tool, named in the definition. With none, the number is missing. Never use the nearest number the adapter does give.

| Needed | Why the adapter isn't enough |
|---|---|
| Revenue, deals | There is no billing adapter, and the `crm` adapters don't read deals |
| Retention, median time between two events | `analytics` has no operation for them |
| The first time someone did an event | `query_events` counts everyone who did it in the dates, first time or not. It is right for events that happen once, such as signup |
| An event on 3 different days (Adoption) | `query_events` doesn't count days per person |
| Staff left out | Only when an event property marks staff, with a `filters` entry. Otherwise offer a definition that counts everyone and says so |
| First reply time, who replied first | On Discord and Slack, `read_channels` gives a thread's first message and a reply count, not the replies. Discourse gives every post with its topic, author and time, so it works there |
| People who only reply in threads | The same limit. On Discord and Slack define `activeMembers` as people who posted in the channels, "thread replies not counted" |
| Tracker items by date | `tracker` has no dated counts |

Settle this at setup, so that a number isn't defined in a way no connected tool can read.

## Reading rules

1. **Two reads per number**: the period and the prior period, with the same definition.
2. **Read all of it.** Follow `next_cursor` to the end. When a list comes back exactly as long as the limit, read on or raise the limit. If it can't be finished, the number is missing: "The tool returned only the first 1,000 threads".
3. **Is 0 real?** It is when the tool answered for the whole range and the event or record type is known to exist: it has a count in the prior period or in the last 90 days. An event that was never recorded is missing: "`teammate_invited` has never been recorded".
4. **Shares of nothing.** No questions asked means the share answered is missing ("No questions were asked"), not 0 and not 100.
5. **Units.** Adapters return rates from 0 to 1: multiply by 100. Minutes, whole people, full currency units (not cents or thousands).
6. **Failures.** Retry a failed call at most twice. On 401 or 403 don't retry: "PostHog refused the connection; reconnect it".
7. **Changed definition.** Read the prior period again with the new definition. If that isn't possible, leave `prior` out. Say in the summary that earlier snapshots count something else.
8. **Handle records in passing.** Matching deals and people means looking at records. Keep only the totals.

## Reasons that help

A reason is one plain sentence of at most 300 characters. It says what is in the way, and what would fix it when there is one thing to do.

| Instead of | Write |
|---|---|
| "N/A" | "No billing tool is connected" |
| "Error 403" | "PostHog refused the connection; reconnect it" |
| "Not enough data" | "No event for this stage in the tracking plan" |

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
      "usagePerDeveloper": { "status": "found", "value": 212.4, "prior": 205.1, "unit": "jobs run per month", "source": "PostHog", "definition": "job_completed events divided by distinct people with one, from PostHog" },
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
- Only `usagePerDeveloper` needs `unit`.
- A missing money number with a target still needs `currency`.
- Leave a section out to turn it off. Never send an empty one.
- Fields that aren't listed are refused, and so is text with an email address or a line break.

## The change that matters most

Pick one, by this order:

1. Take the found numbers that have a `prior`. Leave out counts whose prior is under 30: they jump by chance.
2. Work out the change as a share of the prior. For percentages use points instead, and count 10 points like 10%.
3. Take the largest, up or down.

State the number, the prior and the change. Don't give a cause. With nothing to compare, write "Nothing to compare yet: this is the first snapshot" or why.
