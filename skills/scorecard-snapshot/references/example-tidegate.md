# Example: Scorecard summary for Tidegate

> Match its specificity (what each number counts, reasons with a fix), not its numbers, tools or targets.

Tidegate is an invented job queue for backend teams. This is its second monthly run, on a schedule. The definitions came from the October snapshot.

## Title block

# Scorecard: 2026-11-01 to 2026-11-30

Saved to Quiver, snapshot gtm_41.

## What was saved

30 of 33 numbers, in revenue, journey, product, marketing, sales and DevRel.

- Total company revenue: $84,200 monthly recurring, $81,900 the month before, target $90,000
- Active developers: 1,840, from 1,712, target 2,000
- DevRel: $64,000 influenced revenue from 5 of the 9 deals won, from $51,000, target $75,000

## What is missing

- Advocacy: the tracking plan has no event for this stage. `tracking-plan` can add one.
- Clicks from search: Search Console isn't complete for the last day of November yet. The next run can fill it.
- Cost to acquire a customer: no connected tool has the salaries in it. Connect the finance tool, or change what it counts.

## The change that matters most

Time to first value fell to 38 minutes from 52, a drop of 27%.

## Notes

- Pipeline leaves out 3 open deals that have no amount in HubSpot.

## Score

Score: 9.2/10 against the shipped rubric

The summary ends here. A saved run prints no JSON.

## Behind the summary, not printed

What the run sent to `save_gtm_snapshot`. All 9 deals won in November could be checked for DevRel work, and 5 match the rule.

```json
{
  "period": "monthly",
  "period_start": "2026-11-01",
  "period_end": "2026-11-30",
  "sections": {
    "revenue": {
      "totalRevenue": { "status": "found", "value": 84200, "prior": 81900, "target": 90000, "currency": "USD", "source": "Stripe", "definition": "Monthly recurring revenue on the last day of the period, before tax, from Stripe" },
      "newRevenue": { "status": "found", "value": 5400, "prior": 5100, "currency": "USD", "source": "Stripe", "definition": "Monthly recurring revenue from customers whose first paid subscription started in the period, from Stripe's recurring revenue report" },
      "expansionRevenue": { "status": "found", "value": 1300, "prior": 1200, "currency": "USD", "source": "Stripe", "definition": "Monthly recurring revenue that existing customers added in the period, from Stripe's recurring revenue report" },
      "churnedRevenue": { "status": "found", "value": 4400, "prior": 4100, "target": 4000, "currency": "USD", "source": "Stripe", "definition": "Monthly recurring revenue lost to cancellations and downgrades in the period, from Stripe's recurring revenue report" },
      "acquisitionCost": { "status": "missing", "reason": "No connected tool has the sales and marketing salaries", "currency": "USD", "definition": "Sales and marketing spend, salaries included, divided by customers who first paid in the period, from the finance tool and Stripe" }
    },
    "journey": {
      "discovery": { "status": "found", "value": 22100, "prior": 20950, "source": "PostHog", "definition": "Distinct visitors to the site or docs in the period, from PostHog pageviews" },
      "firstImpression": { "status": "found", "value": 940, "prior": 905, "source": "PostHog", "definition": "Distinct people with signup_completed in the period, from PostHog" },
      "onboardingSetup": { "status": "found", "value": 610, "prior": 588, "source": "PostHog", "definition": "Distinct people with worker_connected for the first time in the period, from a PostHog query" },
      "firstValue": { "status": "found", "value": 402, "prior": 371, "source": "PostHog", "definition": "Distinct people with first_job_completed in the period, from PostHog" },
      "adoption": { "status": "found", "value": 233, "prior": 219, "source": "PostHog", "definition": "Distinct people who reached job_completed on 3 different days in the period, from a PostHog query" },
      "expansion": { "status": "found", "value": 58, "prior": 49, "source": "PostHog", "definition": "Distinct people with second_queue_created in the period, from PostHog" },
      "advocacy": { "status": "missing", "reason": "No event for this stage in the tracking plan", "definition": "Distinct people who invited or referred someone in the period, from PostHog" },
      "timeToFirstValue": { "status": "found", "value": 38, "prior": 52, "target": 30, "source": "PostHog", "definition": "Median minutes from signup_completed to first_job_completed, for people whose first job completed in the period, from a PostHog query" }
    },
    "product": {
      "activeDevelopers": { "status": "found", "value": 1840, "prior": 1712, "target": 2000, "source": "PostHog", "definition": "Distinct people with job_completed in the period, from PostHog, staff excluded" },
      "newDevelopers": { "status": "found", "value": 940, "prior": 905, "target": 1000, "source": "PostHog", "definition": "Distinct people with signup_completed in the period, from PostHog" },
      "usagePerDeveloper": { "status": "found", "value": 212.4, "prior": 205.1, "unit": "jobs run per month", "source": "PostHog", "definition": "job_completed events divided by distinct people with one, from PostHog, staff excluded, in jobs run per month" },
      "developersInProduction": { "status": "found", "value": 366, "prior": 341, "target": 400, "source": "PostHog", "definition": "Distinct people with job_completed where environment is production, from PostHog" },
      "retention": { "status": "found", "value": 71.5, "prior": 70.2, "target": 75, "source": "PostHog", "definition": "Share of last month's active developers who were active again this month, from a PostHog query" }
    },
    "marketing": {
      "websiteVisitors": { "status": "found", "value": 19800, "prior": 18900, "source": "PostHog", "definition": "Distinct visitors to tidegate.example, without the docs, from PostHog pageviews" },
      "signups": {
        "status": "found", "value": 940, "prior": 905, "target": 1000, "source": "PostHog",
        "definition": "Distinct people with signup_completed in the period, from PostHog; channel is first_touch_channel",
        "byChannel": [
          { "channel": "Docs", "value": 388 },
          { "channel": "Search", "value": 241 },
          { "channel": "GitHub", "value": 126 }
        ]
      },
      "searchClicks": { "status": "missing", "reason": "Search Console isn't complete for the last day of the period yet", "definition": "Clicks from Google search to tidegate.example in the period, from Search Console, all pages added up" },
      "aiVisibility": { "status": "found", "value": 31.3, "prior": 27.1, "target": 40, "source": "Quiver", "definition": "Share of AI answers that name Tidegate, in the last run of each prompt set in the period, from Quiver" },
      "contentFirstValue": { "status": "found", "value": 118, "prior": 109, "source": "PostHog", "definition": "Distinct people with first_job_completed in the period who viewed a guide or a post before it, from a PostHog query" }
    },
    "sales": {
      "accountsWithSignals": { "status": "found", "value": 44, "prior": 39, "target": 50, "source": "PostHog", "definition": "Distinct accounts with job_completed from 3 or more people in the period, from a PostHog query" },
      "pipeline": { "status": "found", "value": 212000, "prior": 198000, "currency": "USD", "source": "HubSpot", "definition": "Amount of deals opened by the last day of the period and not closed by then, at the amounts when read, deals without one left out, from HubSpot" },
      "winRate": { "status": "found", "value": 37.5, "prior": 36, "source": "HubSpot", "definition": "Deals won in the period divided by deals won or lost in it, from HubSpot" },
      "timeToClose": { "status": "found", "value": 34, "prior": 36, "target": 30, "source": "HubSpot", "definition": "Median days from a deal's create date to its won date, for deals won in the period, from HubSpot" }
    },
    "devrel": {
      "revenueInfluenced": {
        "status": "found", "value": 64000, "prior": 51000, "target": 75000, "currency": "USD", "dealCount": 5, "source": "HubSpot and PostHog",
        "definition": "Amount of the deals won in the period that match the rule, from HubSpot deals",
        "attributionRule": "A deal counts when someone at the account used DevRel work before the deal opened. Each deal is credited once, to the first touch. DevRel work is docs, tutorials, talks, workshops and community.",
        "byTouchpoint": [
          { "touchpoint": "Docs and tutorials", "value": 41000 },
          { "touchpoint": "Workshops", "value": 23000 }
        ]
      },
      "activeMembers": { "status": "found", "value": 312, "prior": 298, "source": "Discourse", "definition": "Distinct people who posted or replied in public categories in the period, from Discourse, team left out" },
      "answeredWithin24h": { "status": "found", "value": 88, "prior": 84.5, "target": 90, "source": "Discourse", "definition": "Share of questions in the help category with a first reply within 24 hours, from Discourse" },
      "answeredByCommunity": { "status": "found", "value": 46, "prior": 43, "source": "Discourse", "definition": "Share of answered questions in the help category whose first reply came from outside the team, from Discourse" },
      "feedbackSubmitted": { "status": "found", "value": 27, "prior": 31, "source": "Quiver", "definition": "Feedback records created in the period, from Quiver" },
      "feedbackShipped": { "status": "found", "value": 0, "prior": 4, "source": "Quiver", "definition": "Feedback items whose fix was released in the period, from Quiver feedback-close artifacts" },
      "topContent": [
        { "title": "Retries without duplicates", "url": "https://tidegate.example/blog/retries-without-duplicates", "value": 3120, "unit": "visitors" }
      ]
    }
  }
}
```

Feedback shipped is a real 0: Quiver answered, four shipped the month before, and none shipped in November. Its prior is under 30, so it is not picked as the change that matters most.
