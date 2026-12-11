# Example: Research report for Tallowmark

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Tallowmark is an invented company: a flaky-test tracker for CI pipelines. All data below is invented for this example.

## Title block

# Research report: How teams handle flaky tests

Audience: engineering-managers · survey · n = 312 · 6 Oct to 9 Nov 2026 · 27 Nov 2026 · Owner: Tamsin Fairweather · Quiver: artifact/rpt-0107

## 1. Question and data

Question: how often do flaky tests block engineering teams, and what do teams do about it?

| Field | Value |
|---|---|
| Source | survey export `flaky-survey-2026.csv`, questionnaire v3, research entry R-171 |
| n | 312 after exclusions, 341 before |
| Recruitment | invited through Tallowmark's newsletter and a CI community Slack; no incentive |
| Field dates | 6 Oct to 9 Nov 2026 |
| Exclusions | 17 incomplete, 9 duplicate emails, 3 test rows |
| Not in the sample | teams outside the two channels; fewer than 10 respondents from companies over 1,000 engineers |
| Consent | respondents were told aggregate results would be published |

## 2. Summary

214 of 312 (68.6%, 95% interval 63.2 to 73.5) said a flaky test blocked a merge at least once a week. 141 of 312 (45.2%, 95% interval 39.8 to 50.7) said their first response to a failing check is to rerun it, not to investigate. Larger teams were hit more often: 92 of 118 (78.0%, 95% interval 69.7 to 84.5) on teams with 50 or more engineers against 122 of 194 (62.9%, 95% interval 55.9 to 69.4) on smaller ones. Only 41 of 312 (13.1%, 95% interval 9.8 to 17.3) use a dedicated flaky-test tool, and 24 of those 41 still rerun first.

## 3. Findings

### Most teams are blocked weekly

214 of 312 (68.6%, 95% interval 63.2 to 73.5) said a flaky test blocked a merge at least once a week. For an engineering manager, one merge in the week lost to noise is the common case.

| Field | Value |
|---|---|
| Finding | 214 of 312 were blocked by a flaky test at least weekly |
| Type | bar |
| X axis | how often a flaky test blocked a merge (never, monthly, weekly, daily) |
| Y axis | respondents, percent, from zero |
| Data | never 9 of 312 (2.9%, 95% interval 1.5 to 5.4); monthly 89 of 312 (28.5%, 95% interval 23.8 to 33.8); weekly 143 of 312 (45.8%, 95% interval 40.4 to 51.4); daily 71 of 312 (22.8%, 95% interval 18.5 to 27.7) |
| Title | Seven in ten teams are blocked by a flaky test every week |
| Source line | n = 312, newsletter and Slack invitations, 6 Oct to 9 Nov 2026 |

### Larger teams are blocked more often

92 of 118 (78.0%, 95% interval 69.7 to 84.5) on teams of 50 or more engineers were blocked weekly, against 122 of 194 (62.9%, 95% interval 55.9 to 69.4) on smaller teams. The intervals do not overlap.

| Field | Value |
|---|---|
| Finding | Weekly blocking is higher on teams of 50 or more engineers |
| Type | dot plot with intervals |
| X axis | team size group |
| Y axis | percent blocked weekly or more, from zero |
| Data | 50 or more: 92 of 118 (78.0%, 95% interval 69.7 to 84.5); under 50: 122 of 194 (62.9%, 95% interval 55.9 to 69.4) |
| Title | Weekly blocking is more common on teams of 50 or more |
| Source line | n = 312, newsletter and Slack invitations, 6 Oct to 9 Nov 2026 |

## 4. Where the data cuts against us

Tooling alone did not change behaviour. 41 of 312 (13.1%, 95% interval 9.8 to 17.3) use a dedicated flaky-test tool, and of those, 24 of 41 (58.5%, 95% interval 43.4 to 72.2) still rerun a failing check before investigating. Without a tool, 117 of 271 (43.2%, 95% interval 37.4 to 49.1) do the same. The intervals overlap, so the data shows no clear difference. Context proposal raised: add this to `activeHypotheses` as an untested claim, "a tracker changes first response", with R-171 as evidence.

| Field | Value |
|---|---|
| Finding | Rerunning first is no less common with a tool: 24 of 41 against 117 of 271 |
| Type | dot plot with intervals |
| X axis | uses a dedicated flaky-test tool (yes, no) |
| Y axis | percent who rerun first, from zero |
| Data | with a tool: 24 of 41 (58.5%, 95% interval 43.4 to 72.2); without: 117 of 271 (43.2%, 95% interval 37.4 to 49.1) |
| Title | A dedicated tool shows no clear difference in first response |
| Source line | n = 312, newsletter and Slack invitations, 6 Oct to 9 Nov 2026 |

## 5. Method and limits

Respondents answered an online questionnaire (v3, 14 questions). Responses were deduplicated by email address; incomplete responses were dropped. Proportions are reported with 95 percent Wilson intervals; two groups are said to differ only when their intervals do not overlap. Respondents came from Tallowmark's newsletter and one Slack community, so the sample describes readers of those channels, not engineering teams in general. The survey asks for recall of weekly frequency, which respondents may misjudge. Cross-tabulations show association and say nothing about cause.

## 6. Landing page

| Part | Content |
|---|---|
| Headline | 214 of 312 were blocked by a flaky test every week |
| Subhead | 312 engineering managers and developers answered, October to November 2026 |
| Findings | Blocked weekly: 214 of 312. Larger teams are hit more often: 92 of 118 against 122 of 194. First response is a rerun for 141 of 312 |
| Data | Download the aggregate data (CSV) |
| Call to action | Read the report |
| Form | none; the report and data are ungated, per learnings L-9 |
| Meta | Title: How teams handle flaky tests (survey of 312). Description: 214 of 312 respondents are blocked by a flaky test weekly. Findings, data and method from 312 responses |

## 7. Launch plan

| Order | Asset | Owner | Skill | Channel | Tracked link |
|---|---|---|---|---|---|
| 1 | Report and landing page live | Tamsin Fairweather | content-publish | site | utm_campaign=flaky-report |
| 2 | Distribution kit | Tamsin Fairweather | distribution | LinkedIn, X, CI Slack | utm_source set per channel |
| 3 | Newsletter block | Nikolai Hartmann | newsletter | email | utm_content=lead |
| 4 | Press angle on weekly blocking by size | Nikolai Hartmann | pr | two trade outlets | utm_source=press |
| 5 | One post per remaining finding | Tamsin Fairweather | content-recycle | site, LinkedIn | utm_campaign=flaky-report |

## 8. Sources

| Figure | Query or file | Rows used |
|---|---|---|
| 214 of 312 weekly blocked | `flaky-survey-2026.csv`, column q4 in (weekly, daily) | 312 |
| 92 of 118; 122 of 194 | column q4 by column q11 (size) | 312 |
| 41 of 312; 24 of 41; 117 of 271 | columns q9 (tool), q7 (first response) | 312 |

## Open decisions

1. Publish the report with section 4 as written? Recommend: yes. It contradicts the positioning only on first response, and the interval overlap is stated.
2. Skipped: a finding on time lost per week. Reason: the question was open text and only 61 respondents gave a number, so the figure would describe a subset of 61 that chose to answer.
