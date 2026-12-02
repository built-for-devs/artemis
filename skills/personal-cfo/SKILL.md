---
name: personal-cfo
description: "When the person wants to model a personal or household financial scenario: a house purchase with rental income (ADU, bedroom rentals, house-hacking), a renovation budget, a monthly cash flow forecast, a big purchase, or a savings or investment what-if, compared side by side with the sensitivities shown. Also use when they say 'model this scenario', 'house math', 'rental forecast', 'monthly cash flow', 'what if I rent out the ADU', 'compare these housing scenarios', 'should we buy this house', 'house-hack math', 'renovation budget', or the casual 'can we afford this place if we rent a room'. For the buy or don't-buy call itself, see decide. For a company's books, see company-cfo."
metadata:
  version: "0.2.0"
  artemis-inputs: "scenario type, property and financing inputs, rental assumptions, household figures, time horizon"
  artemis-reads: "none"
  artemis-pulls: "artifacts"
  artemis-writes: "artifact"
  artemis-adapters: "none"
  artemis-output-type: "scenario-model"
  artemis-public: "false"
  artemis-decision: "none"
  artemis-source: "coreyhaines31/makerskills skills/personal-cfo @1868b81"
  artemis-license: "MIT"
---

# Personal CFO

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/personal-cfo`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published.

Load `artemis:conventions` first.

This skill is for a household (you + partner): housing decisions, monthly cash flow, big purchases, scenario what-ifs. Pair it with a business-books CFO skill if you also run one for a company — the DNA is the same, the domain is different.

## Intake

This skill models a household's money, not the company's marketing, so it reads no marketing context. It still runs through Quiver so earlier models can be found and compared.

1. **Connection.** `get_context`, reading no fields. Stop on the conventions errors.
2. **Lists.** `list_artifacts` for earlier models (type `other`, tagged `personal-cfo`), so a revisit reuses the earlier inputs and the comparison can show what changed. This replaces the upstream archive index.
3. **Memory.** `recall(query: "personal finance scenario", scope: "me")` when the memory tools exist. Apply what comes back to how the model is run (conservative defaults, horizon the person prefers), never as a number in the model.
4. **Rubric.** Look up the workspace rubric for `scenario-model` (conventions, section 5). When there is none, offer the shipped one in `references/scenario-model-rubric.md`.
5. **Adapters.** None. Market inputs (rental comps, mortgage rates) come from the person or from `artemis:deep-research`, cited.
6. **Questions.** Step 2 below is the questionnaire. Ask it in one batch and ask only what the person and the earlier model don't answer; confirm reused inputs in one line ("Last model used a 6.4% rate and 8% vacancy. Still right?"). Never fill a missing input with a placeholder number. In an unattended run, stop with one `answer` decision naming the missing inputs (conventions, section 11a).
7. **Privacy.** Household finances are personal. Before saving, say in one line that the artifact is readable by the workspace's members and save only on the person's yes; when they decline, print the deliverable in the session and save nothing.

Where the method says to write `inputs.yaml`, `report.md` and `comparison.md` under `~/Documents/personal-cfo/`, or to append to the archive `INDEX.md` under `~/.config/makerskills/`, save one Quiver artifact instead (see Output). Never write a local file, and never write inside the skill's own folder.

## Step 1 — Pick the scenario type

| Invocation | Type | What it models |
|---|---|---|
| `/personal-cfo house` (default for now) | **house** | Buy a house + rental income scenarios (ADU / bedrooms / combinations) + renovations + monthly cash flow |
| `/personal-cfo refi` | **refi** | Refinancing scenarios |
| `/personal-cfo cash-flow` | **cash-flow** | Generic monthly cash flow (income, expenses, savings rate) |
| `/personal-cfo big-purchase` | **big-purchase** | Should we buy X (car, education, equipment) — cash vs finance vs lease comparisons |
| `/personal-cfo side-income` | **side-income** | Adding a side income stream — break-even, tax implications |
| `/personal-cfo savings-what-if` | **savings-what-if** | What if we put $X into Y for N years — index funds, real estate, etc. |

For v0.1, only the **house** template is fleshed out. Others are sketched in `references/templates/` as stubs.

## Step 2 — Gather inputs

Ask in a structured batch. For house mode, see `references/templates/house.md` for the full input questionnaire. Core fields:

**Property**
- Purchase price
- Down payment (% or $)
- Mortgage rate + term (years)
- Property taxes (annual)
- HOA (monthly, if any)
- Homeowner's insurance (monthly)
- Closing costs (estimate)

**Renovations / repairs**
- Day-1 renovations (line items with estimates — kitchen, bath, ADU buildout, etc.)
- Year-1 expected repairs
- Annual maintenance budget (rule of thumb: 1% of purchase price)

**Rental scenarios** (for the house mode)
- ADU monthly rent estimate + vacancy assumption (typical: 5–8%)
- Bedroom 1 monthly rent + vacancy
- Bedroom 2 monthly rent + vacancy
- Utilities split assumption (who pays what)
- Property management cost (if not self-managing)

**Personal**
- Current monthly housing cost (rent or current mortgage)
- Combined household income
- Marginal tax bracket (for mortgage interest + rental income calcs)
- Time horizon for the analysis (typical: 5 yr, 10 yr, 30 yr)

If anything's fuzzy, ask. Don't proceed with placeholder numbers — financial models with wrong inputs are dangerous.

## Step 3 — Build the scenarios

For the house mode, default scenarios to compare:

| Scenario | Description |
|---|---|
| **Baseline** | Own + live in, no rental income |
| **A: ADU only** | Rent the ADU, live in main house |
| **B: 1 bedroom only** | House-hack 1 bedroom, keep ADU empty (or for guests) |
| **C: 2 bedrooms only** | House-hack 2 bedrooms, ADU empty |
| **D: ADU + 1 bedroom** | Both ADU and 1 bedroom rented |
| **E: ADU + 2 bedrooms** | Maximum rental |
| **F: ADU + bedrooms (year 2+)** | Year 1: just ADU while renovating. Year 2+: add bedrooms after partner's comfort |

Let the user customize the scenario list — every house is different.

## Step 4 — Run the math

For each scenario, calculate:

**Monthly**
- Mortgage payment (P&I) — see `references/calculators.md` for the formula
- + Property tax / 12
- + HOA + Insurance + Utilities (owner-paid portion)
- − Gross rental income (rooms + ADU)
- × (1 − vacancy rate) for effective rental income
- − Property management fee (if applicable)
- = **Net monthly housing cost** (negative = positive cash flow)

**Annual**
- Sum of 12 months
- + One-time renovation costs (amortized over time horizon)
- − Tax savings (mortgage interest deduction + depreciation on rented portion)

**Long-term**
- Equity build-up (mortgage paydown + appreciation assumption — default 3%/yr)
- Total cost of ownership at year 5 / 10 / 30
- Return on cash invested vs. alternative (e.g., S&P 500 at 7% real return)

## Step 5 — Output the comparison table

Output to `~/Documents/personal-cfo/<scenario-slug>-<YYYY-MM-DD>/`:
- `inputs.yaml` — all the input numbers (so the analysis is rerunnable + auditable)
- `report.md` — the full analysis with assumptions called out
- `comparison.md` — side-by-side scenario table (the headline output)

### `comparison.md` template

```markdown
# <Property nickname> — scenario comparison

**Date:** YYYY-MM-DD
**Property:** <address or nickname>
**Time horizon:** 10 years
**Key assumptions:** 3%/yr appreciation, 7% S&P alt return, 6% vacancy

| Scenario | Net monthly cost | Annual cost | 10-yr total | Equity @ 10yr | Notes |
|---|---:|---:|---:|---:|---|
| Baseline | $X,XXX | $XX,XXX | $XXX,XXX | $XXX,XXX | No rental income |
| A: ADU | $X,XXX | $XX,XXX | $XXX,XXX | $XXX,XXX | $X,XXX/mo ADU rent |
| B: 1 BR | … | … | … | … | … |
| C: 2 BR | … | … | … | … | … |
| D: ADU + 1 BR | … | … | … | … | … |
| E: ADU + 2 BR | … | … | … | … | … |

## Headline takeaway
<1–2 sentences: which scenario wins on cash flow, which wins on lifestyle, where the inflection points are>

## Sensitivity analysis
- If rates rise 1%: <impact>
- If ADU rent comes in 20% lower: <impact>
- If renovations overrun 30%: <impact>
- If vacancy doubles to 12%: <impact>

## Open questions
- <what would change the recommendation>
- <what to research next — composes with /deep-research>
```

## Step 6 — Archive

Save the scenario folder so future revisits work. The archive index lives in `${MAKERSKILLS_CONFIG:-$HOME/.config/makerskills}/personal-cfo/archive/` (create the directory if missing). Never write archives inside the skill's own folder — skill installs and upgrades re-sync from source and wipe anything saved there. **Migration:** if this skill's folder contains an old `references/scenarios-archive/` with user entries, move those files into the archive directory first.

Append a one-liner to `<archive dir>/INDEX.md` (create if missing):

```markdown
- 2026-06-26 — [<property nickname>](~/Documents/personal-cfo/<slug>-2026-06-26/) — <type> — <headline takeaway>
```

This compounds — when you're considering Property #2 a year later, you can reuse the model and grep past analyses for patterns.

## Step 7 — Surface + offer follow-ups

- Show the comparison table in chat
- Tell the user the workdir path
- Offer:
  - *"Want to run `/deep-research` on rental comps for the area to firm up the ADU and bedroom rent assumptions?"*
  - *"Want to formalize the buy/don't-buy decision through `/decide` once the scenarios land?"*
  - *"Want to capture this analysis to `second-brain raw/` as `note-house-<slug>.md`?"*
  - *"Want me to revisit in 30 days as more info comes in (loan rate locked, inspection done, etc.)?"*

## Output

- **Deliverable.** Follows `references/scenario-model-template.md`: the title block, the inputs table, the scenario comparison table, the headline takeaway, the sensitivity analysis, the lifestyle trade-offs, the open questions and the assumptions and caveats. The inputs table carries what upstream kept in `inputs.yaml`, so a rerun can reuse it. Match the specificity of `references/example-okafor-household.md`, not its property, numbers or scenarios.
- **Becomes.** On the person's yes (Intake, step 7), one artifact: `save_artifact(type: "other", title: "Scenario model: <nickname> <YYYY-MM-DD>", skill_used: "artemis:personal-cfo", tags: ["artemis", "personal-cfo", "<scenario type>"])`. A same-day rerun on the same nickname is `update_artifact`.
- **Score.** Against the `scenario-model` rubric, routed by conventions section 6. A placeholder number presented as a real input, or a missing sensitivity analysis, is an automatic low.
- **Ends with.** No decision. The model is the input to the decision, not the decision: offer `artemis:decide` for the buy, don't-buy or negotiate call, and `artemis:deep-research` for inputs that need market data.

## Notes on quality

- **Conservative assumptions by default.** Default to higher vacancy (8% not 5%), lower appreciation (3% not 6%), 20% buffer on renovation estimates. Real estate optimism is the most reliable way to lose money.
- **Surface the sensitivity, not just the point estimate.** A scenario that's positive only if everything goes right isn't actually positive.
- **Lifestyle is a real variable.** "Living with 2 roommates" can be financially optimal AND a quality-of-life disaster. Note these tradeoffs in the report, even if they aren't quantified.
- **Tax calcs are starting points, not authoritative.** This skill estimates; an accountant verifies. Flag this in the report.
- **The decision isn't here — the inputs to the decision are.** This skill produces the model. `/decide` makes the call.

## Future templates (sketched in references/templates/)

- `refi.md` — refinance scenarios
- `cash-flow.md` — generic monthly budget
- `big-purchase.md` — cash vs finance vs lease for big-ticket items
- `side-income.md` — adding a side income stream
- `savings-what-if.md` — investment what-ifs

v0.1 ships only `house.md` fleshed out. Add others when the use case is real.

## Related

- `artemis:decide`: once the scenarios land, the buy, don't-buy or negotiate call goes through decide. Cash flow analysis is input, not the decision itself.
- `artemis:deep-research`: inputs that need market data, such as rental comps, mortgage rate trends, neighborhood trajectory and comparable sales.
- `artemis:business-brainstorm`: when the scenario turns into a business (short-term rental, multi-unit purchase, scaling to several properties).
- `artemis:second-brain`: capture the analysis to the person's own vault as `raw/note-house-<slug>.md`.
- `artemis:company-cfo`: the same discipline applied to a company's books.
