# CFO snapshot template

The skeleton every monthly snapshot fills. It specifies the sections of `report-template.md` (the upstream template, kept as published) with four parts each: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The phases are in `../SKILL.md`; the cash method is in `eom-cash-methodology.md`.

## Title block

- **Purpose:** tells leadership which month this is, who ran it and what data it covers.
- **Length:** 20 to 40 words.
- **Structure:** `# <YYYY-MM> Monthly Snapshot`, then `**Report date**`, `**Prepared by**`, `**Data through**`, one line each.
- **Voice notes:** no commentary in the title block.

## 1. TL;DR

- **Purpose:** leadership sees the month and the recommendation in one glance.
- **Length:** 60 to 150 words.
- **Structure:** `## TL;DR`, the status table from `report-template.md` (Metric, Value, vs prior month, Status: net cash change, ending balance against the floor, current MRR, trailing 3-month average, runway), then `**Recommendation**` in one or two sentences.
- **Voice notes:** status as green, amber or red against the config's floor and targets, not by feel.

## 2. Cash In

- **Purpose:** leadership sees where money came from.
- **Length:** 60 to 200 words.
- **Structure:** `## Cash In`, the by-source table (Source, Amount, Notes) with a total row, then notable inflows as one-line bullets.
- **Voice notes:** revenue net of processing fees, and said so.

## 3. Cash Out

- **Purpose:** leadership sees where money went, in the same categories as every other month.
- **Length:** 80 to 250 words.
- **Structure:** `## Cash Out`, the by-category table (Category, Amount, vs prior month, Notes) using the config's categories, a total row, then notable outflows.
- **Voice notes:** the config's categories, unchanged mid-year. Internal transfers and card autopay double counts excluded, per `traps.md`.

## 4. Payroll breakdown

- **Purpose:** leadership sees payroll verified against the payroll tool.
- **Length:** 40 to 150 words.
- **Structure:** `## Payroll breakdown`, the table (Line, Bank total, Payroll API total, Residual) and currency notes.
- **Voice notes:** aggregated to category level unless the config says readers are leadership only.

## 5. Distributions

- **Purpose:** leadership sees who was paid and any partner missing.
- **Length:** 30 to 120 words.
- **Structure:** `## Distributions`, expected count, the table (Partner, Amount, Sent, Received, Notes), anomalies flagged.
- **Voice notes:** N of N expected stated; a missing one is flagged, never assumed deferred.

## 6. Revenue metrics

- **Purpose:** leadership sees MRR, subscriptions and churn.
- **Length:** 80 to 250 words.
- **Structure:** `## Revenue metrics`, MRR (current, prior, delta), active subscriptions, the churn table and the new-subs table, churn rate.
- **Voice notes:** customer names anonymized unless the config allows them.

## 7. Forward projection

- **Purpose:** leadership sees the next six months under one to three scenarios, including the intramonth low.
- **Length:** 80 to 200 words.
- **Structure:** `## Forward projection`, one subsection per scenario with month 3 and month 6 EOM and low, and the trigger or assumption.
- **Voice notes:** estimates, framed as estimates. The low is compared to the floor.

## 8. Recommended actions

- **Purpose:** leadership decides; each action becomes one decision.
- **Length:** 40 to 150 words.
- **Structure:** `## Recommended actions`, a numbered list: action, owner, deadline, the figure it rests on.
- **Voice notes:** decidable by yes or no. No action moves money from this skill.

## 9. Open items

- **Purpose:** the next run knows what to resolve.
- **Length:** 20 to 100 words.
- **Structure:** `## Open items`, a checklist; each item becomes a Quiver task.
- **Voice notes:** concrete: what to verify and where.

## 10. Why paragraph

- **Purpose:** the section leadership reads first: what happened and why, in prose.
- **Length:** 120 to 300 words, two to four paragraphs.
- **Structure:** `## Why paragraph (plain English)`.
- **Voice notes:** reference the prior month where there is continuity. No guarantees about the future.
