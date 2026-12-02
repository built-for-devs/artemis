# Example: DevRel advice for Gridline

> Match its specificity (facts sourced, one recommendation, a revenue sentence with a current number, a next action with an owner), not its pillar, numbers or recommendation.

One finished piece of advice, filled to `devrel-advice-template.md`, for an invented company: Gridline, a time-series database for IoT teams, Series A, two DevRel people.

## Title block

# DevRel advice: what should DevRel report to the board?

Audience: iot-platform-engineers · 2026-11-03 · Pillar: Metrics · Stage: Series A · Quiver: artifact "DevRel advice: what should DevRel report to the board? 2026-11-03"

## 1. The question

The CEO asked DevRel for one slide in the board deck. The team's current report lists talks given, blog posts and Discord members.

| Fact | Value | Source |
|---|---|---|
| Monthly signups | 1,840 | Weekly report artifact, 2026-10-27 |
| Signups reaching First Value (first query on ingested data) | 22 percent | Journey audit artifact, 2026-09-15 |
| Median TTV | 3 days | Journey audit artifact, 2026-09-15 |
| Revenue influenced | Not measured | No artifact or analytics event |
| Discord members | 4,100 | Supplied by the person |

## 2. The answer

**Report the three North Stars, not activity: Developer Active Users, median TTV, and revenue influenced, with TTV as the headline.**

From `metrics-framework.md`: the board cares about outcomes. Gridline already has two of the three numbers. 22 percent of signups reaching First Value, with a median of three days, is the story: it says where growth leaks and what DevRel is fixing. Discord members belongs in the appendix as top-of-funnel health, one of the Five Key Numbers, not on the slide. Revenue influenced is not measured; the slide says so and names the date it will be.

## 3. Why it matters for revenue

This matters because it will reduce TTV by making it the number the board asks about every quarter. TTV moves Developer Active Users, currently 22 percent of 1,840 signups, about 405 a month.

## 4. The failure mode

Reporting talks and posts because they are easy to count. The board reads activity as cost without return, and DevRel budgets are cut on exactly that slide.

## 5. One thing to do today

Ask engineering to tag accounts created from a DevRel-sourced UTM so revenue influenced can be computed. Owner: Ruth. Quiver task "Tag DevRel-sourced accounts for revenue influence".

## 6. The full work

`dashboards` builds the North Stars dashboard; `leadership-report` writes the quarterly board section from it.
