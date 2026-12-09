# The standalone dashboard file

The dashboard is the open-source DevRel Metrics Dashboard (https://github.com/tessak22/devrel-metrics). It has no server and no account: the person chooses **Import**, then JSON, and picks the file. Its schema is `docs/SCHEMA.md` in that repo.

Two rules come from how it works:

- **A section in the file replaces that whole section.** Saved values the file doesn't have are gone.
- **It has no "missing".** Every number in a section is required, with a few exceptions below. So a section goes in only when every required number was found. Never fill a gap with 0, and never with the prior value.

## What goes in

| Dashboard section | Write it when | From the snapshot |
|---|---|---|
| `meta` | `northStars` or `funnel` is written, and the company, product and currency are known | `company`, `product` and `currency` as the person gave them, `period`, and `lastUpdated` (now, ISO 8601) |
| `northStars` | all three numbers are found, each with `prior` and `target` | `activeUsers` from `product.activeDevelopers`; `timeToValue` from `journey.timeToFirstValue` with `"unit": "minutes"`; `revenueInfluence` from `devrel.revenueInfluenced`. Each is `{ current, prior, target }` |
| `funnel` | `discovery`, `onboardingSetup`, `firstValue`, `adoption` and `expansion` are found, each with `prior` | `stages.<stage>` is `{ volume, priorVolume }`. Add `firstImpression` and `advocacy` only when found with `prior`. `timeToValue` is a list: one row `{ "milestone": "Signup -> First value", "median", "prior", "target", "unit": "min" }` when `timeToFirstValue` has value, prior and target, else `[]` |

`meta.currency` must be the currency of `revenueInfluence`. Without a known currency leave `meta` out.

## What never goes in

| Dashboard section | Why the snapshot can't fill it |
|---|---|
| `fiveKeyNumbers` | also needs developers at mid-market accounts and total community size. The person can import the numbers they have as CSV, which keeps the values that aren't in the file |
| `content` | needs posts, engagement, traffic and signups per channel |
| `feedback` | needs four more counts between submitted and shipped, and where feedback came from |
| `community` | needs counts of questions, deflected tickets, new members and more; the snapshot has shares |
| `revenueInfluence` | needs accounts per touchpoint, and fundraising numbers such as NPS and acquisition cost |
| `history` | needs total community size in every row, and a new list replaces all of the old one |

## What has no place

Tell the person about each of these that applies:

- All company revenue numbers, the Marketing and Sales numbers, retention, definitions, the attribution rule, the deal count, sources and reasons are only in the snapshot file.
- Time to first value without a target or a prior has no row: the dashboard needs all three. Say the number and that it is only in the snapshot file.
- A journey stage with a real 0 shows as "No data" in the dashboard.
- The dashboard doesn't store the period's dates, only weekly, monthly or quarterly.

## What to say before the import

One line for each section in the file:

- `meta`: replaces the company, product, period and currency.
- `northStars`: replaces all three north stars and their targets.
- `funnel`: replaces all stages, **and removes every saved time-to-value milestone and stage metric** the file doesn't have.

Then: "Your first import also removes all the demo numbers. Export first if you have typed in numbers you want to keep."

## Example

```json
{
  "meta": { "company": "Tidegate", "product": "Tidegate Queue", "period": "monthly", "currency": "USD", "lastUpdated": "2026-12-01T09:00:00Z" },
  "northStars": {
    "activeUsers": { "current": 1840, "prior": 1712, "target": 2000 },
    "timeToValue": { "current": 38, "prior": 52, "target": 30, "unit": "minutes" },
    "revenueInfluence": { "current": 64000, "prior": 51000, "target": 75000 }
  },
  "funnel": {
    "stages": {
      "discovery": { "volume": 22100, "priorVolume": 20950 },
      "firstImpression": { "volume": 940, "priorVolume": 905 },
      "onboardingSetup": { "volume": 610, "priorVolume": 588 },
      "firstValue": { "volume": 402, "priorVolume": 371 },
      "adoption": { "volume": 233, "priorVolume": 219 },
      "expansion": { "volume": 58, "priorVolume": 49 }
    },
    "timeToValue": [
      { "milestone": "Signup -> First value", "median": 38, "prior": 52, "target": 30, "unit": "min" }
    ]
  }
}
```

`advocacy` is not in this file because it had no number.
