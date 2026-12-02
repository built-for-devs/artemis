# Scenario model template

The skeleton every personal-cfo model fills. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The formulas are in `calculators.md`; the house questionnaire is in `templates/house.md`.

## Title block

- **Purpose:** tells the household in one glance which property or purchase was modeled, of which type, and when.
- **Length:** 20 to 40 words.
- **Structure:** `# <Nickname>: scenario comparison`, then one line: scenario type, date, time horizon, and the earlier model it revisits (title and date) or "first model".
- **Voice notes:** no adjectives, no verdict in the title.

## 1. Inputs

- **Purpose:** makes the model rerunnable and auditable; a revisit reuses these rows.
- **Length:** a table, 10 to 40 rows.
- **Structure:** a table with columns `Input | Value | Source`, grouped under the questionnaire headings (property, financing, holding costs, renovations, rental, personal). Source is "supplied", "earlier model <date>", or a cited URL.
- **Voice notes:** no placeholder values. An estimate the person accepted is marked "estimate, verify".

## 2. Scenario comparison

- **Purpose:** the headline output: the household compares the scenarios on one screen.
- **Length:** a table of 3 to 8 rows.
- **Structure:** a table with columns `Scenario | Net monthly cost | Annual cost | <horizon> total | Equity at <horizon> | Notes`, Baseline first. One line under it naming the key assumptions (appreciation, alternative return, vacancy).
- **Voice notes:** dollar figures rounded to the nearest dollar; negative net cost labeled as positive cash flow.

## 3. Headline takeaway

- **Purpose:** the household knows which scenario wins on cash flow, which on lifestyle, and where the inflection points are.
- **Length:** 40 to 80 words.
- **Structure:** one or two sentences, then one line naming the inflection point (the rent, rate or vacancy at which the ranking flips).
- **Voice notes:** states the result; does not make the buy decision.

## 4. Sensitivity analysis

- **Purpose:** shows whether a scenario stays sound when inputs move against it.
- **Length:** 4 to 8 rows.
- **Structure:** a table with columns `Change | Scenario most affected | New net monthly cost | Still positive?`. Rows at minimum: rate up 1 point, rent 20% lower, renovations 30% over, vacancy doubled.
- **Voice notes:** a scenario positive only when everything goes right is called out by name.

## 5. Lifestyle trade-offs

- **Purpose:** keeps the unquantified costs (roommates, landlord work, privacy) next to the numbers.
- **Length:** 40 to 120 words.
- **Structure:** one bullet per scenario that has a trade-off, naming it plainly.
- **Voice notes:** no judgment of the household's preferences; names the trade-off, not the answer.

## 6. Open questions

- **Purpose:** what would change the recommendation and what to research next.
- **Length:** 2 to 6 bullets.
- **Structure:** bullets, each naming the input it would change and the skill that answers it (`deep-research` for market data, `decide` for the call).
- **Voice notes:** concrete questions, never "do more research".

## 7. Assumptions and caveats

- **Purpose:** the household and their accountant see what was assumed and what was estimated.
- **Length:** 40 to 100 words.
- **Structure:** bullets: conservative defaults used, tax treatment estimated, the line "Tax figures are estimates; an accountant verifies them."
- **Voice notes:** always present, never softened.
