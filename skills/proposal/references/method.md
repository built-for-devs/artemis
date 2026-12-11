# Method detail

Loaded when a step in `SKILL.md` needs the working rules.

## Gaps: ask, propose or mark

| Gap | What the run does | Written as |
|---|---|---|
| Price source, signatory, start date | asks the person; with the scope when Quiver holds none, the only things it asks for | `[price to supply]`, `[signatory to supply]`, `start + n days` |
| Milestone dates, the prospect's own reviews included | proposes them, counted from the start date and inside the length the person stated; with no stated length, the spacing is also an assumption in section 4 | `2027-03-05 (proposed)` or `start + 14 days (proposed)` |
| Date by which a target or baseline is agreed | proposes the last working day before the start date, or 14 days after the proposal's date when there is no start date | `to agree by 2027-01-29 (proposed)` |
| Milestone owner | proposes the person whose role in the notes fits: ours from the deal team, theirs from the named contacts, the champion when no one fits better | `<name> (proposed)` |
| Offer validity | 30 days from sending | `default` |
| Basis, payment timing, tax | never proposed; one task for the price owner covers them with any missing amount | `[owner to supply]` in Terms |
| Baselines, volumes, effort, go-live promises, anything else only a person knows | never proposed; a task for its owner | `[owner to supply]` |

A proposed date or owner is our suggestion, not something the prospect or the delivery team agreed. Never word it as agreed, and never propose a price, a target value or a fact.

## Success criteria

| Criterion | Measure | Baseline | Target | Who measures | Status |
|---|---|---|---|---|---|

- The measure names a number a system can produce: "median time to export an audit trail for one claim".
- Baseline and target come from the prospect. If either is missing, the status is `to agree by <date>`: the date by which the prospect and the owner agree it, proposed by the run when no one gave one.
- Two to four criteria. More than four dilutes acceptance.
- A criterion the product cannot affect is not included.

## Scope

Three lists, kept apart.

| List | Each item has | Test |
|---|---|---|
| In scope | what is delivered or enabled; acceptance test; the milestone it belongs to | a third party can say whether it was done |
| Out of scope | the thing and the reason or where it belongs | someone on the prospect's side would otherwise assume it |
| Assumptions | the assumption; what changes if wrong (price, date, scope) | each has an owner who can confirm it |

Items promised from a demo are checked against context before they enter the list: a feature that context does not describe is not promised.

## Milestones

| Milestone | Delivered | Owner (ours) | Owner (theirs) | Date | They provide |
|---|---|---|---|---|---|

- Use "workstream" and "milestone". With a start date, every date is a calendar date; without one, `start + n days`, with the start date as an open decision.
- Dates the delivery owner has not given are proposed and marked `proposed`, with one task for the delivery owner to confirm them. Effort and staffing come only from the delivery owner.
- A go-live or delivery promise the person asks for is different: without a date from the delivery owner the cell is `[owner to supply]` and a task is created.
- The last milestone is the review against the success criteria.

## Commercials

| Item | Basis | Amount | Terms | Source |
|---|---|---|---|---|

- Source is the pricing artifact title or `told by <name>`.
- Currency, tax treatment and payment timing are stated as given by the source; the skill does not add them.
- Discounts appear as a line, with the person who approved them.
- The offer's validity date is stated. A default of 30 days from sending is allowed and labelled `default`.
- Contract terms are referenced by document name: "Subject to the Master Services Agreement, version 3 (provided by legal)."

## Risks and assumptions

| Risk | Where it came from | Mitigation | Owner |
|---|---|---|---|

Sources: the prospect's own concerns first, then `objections` entries that appeared in the deal, then delivery risks the owner named. A mitigation is something the company does, not a promise of an outcome.

## Acceptance

- Who signs, by title and name.
- The one action: "reply to this message with the signed order form".
- What happens on acceptance: who contacts whom, within how many business days when the person gave a number; otherwise leave the number out.
- The validity date.

## Worked example, a criterion

Prospect said: "A regulator request takes my team two days to answer because we stitch exports together by hand."

| Criterion | Measure | Baseline | Target | Who measures | Status |
|---|---|---|---|---|---|
| Time to produce an audit trail for one claim | hours from request to a complete export | about 16 working hours (told by Jun Okeke, 2026-11-19) | to agree | Orrin compliance team | to agree by 2027-01-08 (proposed) |

The baseline is sourced and tagged; the target is not invented; the agreement date is proposed and says so.
