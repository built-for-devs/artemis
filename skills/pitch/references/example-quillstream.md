# Example: Pitch for Quillstream

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Quillstream is an invented company: a streaming log pipeline for small engineering teams. All figures and sources are invented for this example.

## Title block

# Pitch: Quillstream for Ashgrove Capital

Reader: investor · Action wanted: a 30-minute call about a seed round · 2026-07-14 · Owner: Priya Venkat (CEO) · Quiver: artifacts/171

## 1. The story in one paragraph

Small engineering teams run log pipelines they did not choose to maintain: a collector, a queue and a search index that one person understands. Quillstream replaces the three with one binary and a hosted index. It reads the logs teams already write, from files and stdout. A change to a cloud provider's log pricing in January 2026 pushed small teams to look for alternatives. The strongest measured number is cohort retention, with weekly active teams rising release over release; both are in section 5. We are raising a seed round to hire engineers and a developer advocate; section 10 has the amount and use of funds.

## 2. The problem

Small teams with no platform group keep a log pipeline running without a person responsible for it.

| What they do | What it costs them | In their words | Source |
|---|---|---|---|
| Run a collector, a queue and a search cluster | An engineer's attention every week; outages when it fills | "Nobody owns it, and everybody gets paged by it." | research/52 |
| Pay a hosted provider per gigabyte | The bill rose after the January pricing change | "We turned off debug logs to keep the bill flat." | quotes/19 |

## 3. Why now

| Change | Evidence | Date |
|---|---|---|
| A major cloud provider changed per-gigabyte log pricing | Provider pricing page, archived copy attached | 2026-01-08 |
| Open-source collectors reached a stable 1.0 | Release notes of the collector project | 2025-11-20 |

## 4. The product and its position

> Quillstream is one binary and a hosted index that gives small engineering teams searchable logs without running a pipeline.

It reads logs from files and stdout. It ships them to a hosted index in the team's region. Search is a CLI and a web page. Quillstream is for teams without a platform group; teams with a dedicated observability group are not the audience.

## 5. Traction and fundraising metrics

The strongest measured number is retention: 71 percent of teams active in March were active in June (measured, analytics cohort).

| Group | Metric | Value | Period | Source | Status |
|---|---|---|---|---|---|
| Growth | Teams active weekly | 1,840 | week of 2026-06-22 | `get_metrics` snapshot of 2026-06-28 | measured |
| Growth | Monthly recurring revenue | $61,400 | June 2026 | billing export from Joel Tran (finance) | provided |
| Satisfaction | Developer satisfaction survey, share rating 4 or 5 of 5 | 83 percent of 214 respondents | May 2026 | research/58 | measured |
| Retention | March cohort active in June | 71 percent | March to June 2026 | analytics cohort from `get_metrics`, snapshot of 2026-06-28 | measured |
| Engagement | Median searches per active team per week | 46 | June 2026 | analytics | measured |
| Unit economics | Gross margin | none | none | none | missing |
| Unit economics | CAC payback | none | none | none | missing |

Growth: weekly teams rose with each release of the CLI. Satisfaction: the survey went to teams active in April. Unit economics: Joel Tran holds the cost data; tasks created.

## 6. Competition

| Alternative | Kind | Where it is ahead | Where we are ahead | Evidence |
|---|---|---|---|---|
| Self-run collector, queue and index | in-house | Full control, no vendor cost at small volume | No on-call load; no pipeline to run | research/52, P-3 |
| Cloud provider's log service | platform feature | Already in the account, no new vendor review | Priced flat per team, not per gigabyte | pricing pages, 2026-01-08 |
| Logsmith | named competitor | Larger feature set and integration catalog | One binary to install against Logsmith's multi-part setup | intel/9 |

## 7. Market and business model

| Item | Figure | How derived | Source | Status |
|---|---|---|---|---|
| Small engineering teams in our regions | needs source | none | none | needs source |
| Price per team | $49 per month at the median plan | list price | pricing page | measured |
| Gross margin | none | none | none | missing |

Market size stays out of the narrative; Dana Ruiz supplies a cited count to add it.

## 8. How developers adopt it

| Channel or motion | What it has produced | Metric | Period | Source | Status |
|---|---|---|---|---|---|
| Open-source CLI on GitHub | 62 percent of new teams | Teams with a CLI install before signup | Q2 2026 | analytics | measured |
| Migration guide from the cloud provider | 140 signups | Signups with the guide as referrer | May to June 2026 | analytics | measured |

## 9. Team

Priya Venkat, CEO: led logging infrastructure at a payments company. Tomas Reyes, CTO: wrote the collector's first release. Both as provided by Priya Venkat.

## 10. The ask

| Round | Amount | Use of funds | What it produces |
|---|---|---|---|
| Seed | $2.5 million | Two engineers, one developer advocate, 18 months of hosting (provided, Priya Venkat) | Hosted index in two more regions; a migration guide for each of the two largest alternatives |

## 11. Hard questions

| Question | Answer | Proof |
|---|---|---|
| Why would a team not use their cloud provider's service? | Per-gigabyte pricing; teams cut debug logs to hold the bill | quotes/19 |
| What stops a larger player copying this? | No answer yet; task created | |
| What is the gross margin? | No answer yet; Joel Tran to supply | task |

## Open decisions

1. Approve this pitch narrative for Ashgrove Capital as drafted, for you to share? Recommend: no, because gross margin and CAC payback are not supplied; the narrative states the gaps.
2. Gross margin and CAC payback, owner Joel Tran. Recommend: supply both before the call.
3. A cited count of target teams, owner Dana Ruiz.
