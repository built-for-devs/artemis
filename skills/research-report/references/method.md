# Method detail

## Sample checks

Record, in this order, before computing anything:

| Check | What to write down |
|---|---|
| n | respondents or users after exclusions, and before |
| Recruitment | where and how people were invited; incentive if any |
| Field dates | first and last response dates |
| Exclusions | rows dropped, each reason with a count |
| Who is missing | roles, company sizes or regions the sample lacks |
| Consent | whether respondents were told results would be published |

A sample of the company's own readers is allowed. The report says it is that, and does not call it "the industry".

## Intervals

Report each proportion as `<count> of <n> (<percent>%, 95% interval <low> to <high>)`, a 95 percent Wilson interval, or as the count alone, `<count> of <n>`. Never a percentage by itself. This script runs as written and prints the figures for 214 of 312:

```
python3 -c "
from math import sqrt
k, n, z = 214, 312, 1.96
p = k / n
d = 1 + z * z / n
c = p + z * z / (2 * n)
m = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n))
print(f'{k} of {n} ({p * 100:.1f}%, 95% interval {(c - m) / d * 100:.1f} to {(c + m) / d * 100:.1f})')
"
```

Output: `214 of 312 (68.6%, 95% interval 63.2 to 73.5)`. Change `k` and `n` for each figure.

By hand, only when no tool runs code, and only for whole-sample figures. Every one shares the same n, so steps 1 and 2 are done once:

1. d = 1 + 3.8416 / n, and a = 1.9208 / n.
2. b = 0.9604 / n².
3. For each figure, p = k / n, centre c = p + a, margin m = 1.96 × √(p × (1 - p) / n + b).
4. Low = (c - m) / d, high = (c + m) / d.

Check for 214 of 312: d = 1.01231, a = 0.00616, p = 0.68590, c = 0.69205, m = 0.05187, low 63.2, high 73.5. Subgroup figures are written as counts alone.

Rules:

- Subgroups under 30 respondents are not reported as findings.
- Two groups differ when their intervals do not overlap. Overlap means the report says there is no clear difference.
- Rounding: percentages to one decimal, in tables and in prose.
- A cross-tab shows association. The report never writes "causes" or "because".

## Product data

Counts of fewer than 20 users are not reported. Describe what was counted (events, accounts or users), the period, and what was excluded (internal accounts, trials). When the analytics adapter returns sampled data, say so.

## Signals

A count of mentions is a count of mentions. Write "11 of the 60 interview notes mention X", not "18 percent of developers". Group by what people said in their words; keep the entry id with each group.

## Chart rules

Each chart is a table in the report, rendered from it afterwards:

| Field | Value |
|---|---|
| Finding | the sentence the chart proves, its number as `<count> of <n>` with no percent |
| Type | bar, stacked bar, dot plot or line; pie charts are not used |
| X axis | what it shows, with units |
| Y axis | what it shows; bars start at zero |
| Data | each bar as count, n, percent and interval; a subgroup bar computed by hand is its count and n alone |
| Title | the finding as a sentence, with no percent |
| Source line | "n = <n>, <recruitment>, <field dates>" |

One idea per chart. Intervals are drawn as error bars on dot plots and listed in the data table for bars.

## Landing page

| Part | Content |
|---|---|
| Headline | the top finding, its number as `<count> of <n>` |
| Subhead | who was asked, how many, when |
| Findings | the three strongest as one line each, numbers as `<count> of <n>` with no percent, with a link to the full report |
| Data | a download link for the aggregate data, when consent allows |
| Call to action | read the report; a second action for the product only after it |
| Form | present only when the workspace gates the PDF; email only |
| Meta | a title of up to 60 characters and a description of up to 155 characters naming the top finding as a count |

## Launch plan

An ordered table: step, asset, owner, skill that produces it, channel, link to track. The assets, in the order a report is usually used: the report and landing page live; a distribution kit for the audience's channels; a newsletter block; press angles when a finding is news; a short post for each of the other findings across following weeks (`content-recycle` takes them). Owners are named people from memory or the person.
