# Example: Scenario model for the Okafor household

> Match its specificity (every input sourced, figures reproducible, the inflection point named, open questions tied to an input), not its property, numbers or scenarios.

One finished model, filled to `scenario-model-template.md`, for an invented household: Ada and Femi Okafor, comparing rental scenarios on a house with a detached ADU.

## Title block

# Linden Street: scenario comparison

Type: house · 2026-11-18 · Horizon: 10 years · First model

## 1. Inputs

| Input | Value | Source |
|---|---|---|
| **Property** | | |
| Purchase price | $620,000 | supplied (listing) |
| Closing costs | 3% ($18,600) | estimate, verify |
| Down payment | 20% ($124,000) | supplied |
| **Financing** | | |
| Rate and term | 6.5% fixed, 30 years | supplied (lender quote 2026-11-14) |
| PMI | none (20% down) | supplied |
| **Holding costs** | | |
| Property tax | $7,440 a year | supplied (county assessor) |
| Insurance | $1,800 a year | supplied (quote) |
| Owner-paid utilities | $280 a month | estimate, verify |
| Maintenance | 1% of price, $517 a month | default |
| **Renovations** | | |
| Kitchen | $30,000 plus 20% buffer = $36,000 | supplied (contractor bid) |
| ADU fit-out | $12,000 plus 20% buffer = $14,400 | supplied (contractor bid) |
| **Rental** | | |
| ADU rent | $1,600 a month | supplied (three listings within a mile) |
| Bedroom rent | $950 a month each | supplied |
| Vacancy | 8% | default |
| Management | self-managed | supplied |
| **Personal** | | |
| Current rent | $3,100 a month | supplied |
| Household income | $214,000 | supplied |

## 2. Scenario comparison

| Scenario | Net monthly cost | Annual cost | 10-yr total | Equity at 10 yr | Notes |
|---|---:|---:|---:|---:|---|
| Baseline | $4,702 | $56,424 | $600,240 | $412,732 | No rental income |
| A: ADU | $3,230 | $38,760 | $438,000 | $412,732 | $1,472 effective ADU rent |
| B: 1 BR | $3,828 | $45,936 | $495,360 | $412,732 | One housemate |
| C: 2 BR | $2,954 | $35,448 | $390,480 | $412,732 | Two housemates, ADU empty |
| D: ADU + 1 BR | $2,356 | $28,272 | $333,120 | $412,732 | |
| E: ADU + 2 BR | $1,482 | $17,784 | $228,240 | $412,732 | Maximum rental |

Assumptions: 3% a year appreciation, 8% vacancy, 7% real return as the alternative, 10-yr totals include renovations.

## 3. Headline takeaway

Scenario A (ADU only) keeps the main house private and costs $130 a month more than today's $3,100 rent. C, D and E cost less than today's rent; D and E win on cash flow but bring housemates into the main house.

Inflection point: A matches current rent when effective ADU rent reaches $1,602 (rent of $1,741 at 8% vacancy).

## 4. Sensitivity analysis

| Change | Scenario most affected | New net monthly cost | Still below current rent? |
|---|---|---:|---|
| Rate up 1 point (7.5%) | Baseline | $5,035 | no |
| ADU rent 20% lower | A | $3,524 | no |
| Renovations 30% over | A | $3,230 monthly; 10-yr total $453,120 | no |
| Vacancy doubled (16%) | E | $1,762 | yes |

A beats current rent only at an ADU rent of $1,741 or more. D and E stay below current rent under every row; C does not survive the rate rise ($3,287).

## 5. Lifestyle trade-offs

- C, D and E: one or two housemates in the main house. Ada named privacy as the deciding factor on the call.
- A, D and E: landlord work for the ADU (tenant search, repairs), estimated at four hours a month.
- Baseline: no landlord work, highest cost.

## 6. Open questions

- Is $1,600 the right ADU rent? Three listings is a thin sample. `deep-research` on rental comps changes the A row and the inflection point.
- Will the rate lock hold at 6.5% past 2026-12-15? Changes every row.
- Buy, don't buy, or offer lower? That call goes to `decide`, with this model as its input.

## 7. Assumptions and caveats

- Conservative defaults: 8% vacancy, 3% appreciation, 20% renovation buffer.
- Mortgage interest deduction and depreciation on the rented portion are not netted into the monthly figures.
- Tax figures are estimates; an accountant verifies them.

Score: 22/25 (8.8/10). Shape: strong on inputs and sensitivity; the rental comps are the weakest input, so input integrity is the dimension to fix first.
