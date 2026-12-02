# Example: Wall breakdown for Pinecrest API

> Match its specificity (assumptions sourced, angles different in kind, dead angles with the constraint named, next actions with owners), not its wall, techniques or angle count.

One finished breakdown, filled to `wall-breakdown-template.md`, for an invented company: Pinecrest API, a geocoding API for logistics developers, six people.

## Title block

# Wall: can't get listed in the GitHub Marketplace

**Date:** 2026-09-14
**Invoked by:** user
**Wall type:** gatekeeper
**Goal it blocked:** get Pinecrest in front of developers at the moment they wire up a logistics workflow in GitHub Actions

## The wall as stated

"GitHub rejected our Marketplace listing. It's impossible to get in without being a verified publisher, and that needs a domain we can't verify."

Attempts: submitted the app listing twice; emailed Marketplace support once.
Source of the no: a rejection email citing "publisher verification incomplete".

## The wall decompiled

Restated: "Our listing was refused because verification is incomplete, and we don't know how to verify the domain our docs live on."

**One level up:** be found by developers building logistics workflows in CI.
**One level down:** verification fails because the docs domain is on a hosting provider where we can't add a TXT record.

## Assumptions attacked

| Assumption | Verified fact or inherited belief | Source | Held or broke |
|---|---|---|---|
| The listing must use the docs domain | Inherited belief | none | Broke: any domain the org owns can verify |
| Marketplace is where these developers look | Inherited belief | none | Partly: research shows Actions users search the Actions catalog by name |
| We can't add DNS records | Verified fact for the docs host | Hosting provider docs | Held, but irrelevant once the domain changes |
| A rejection is final | Inherited belief | Rejection email says "resubmit when resolved" | Broke |

## Techniques run

- T1 assumption autopsy: the domain belief broke.
- T10 interrogate the no: the rejection is about verification, not about the product.
- T4 altitude shift: the goal is discovery in CI, which a Marketplace listing is one path to.
- T6 analogical transfer: how other API companies show up in Actions without a listing.

## Angles

| # | Angle | Technique | Bucket | First action or reason it died |
|---|---|---|---|---|
| 1 | Verify with pinecrest.dev, which we control at the registrar | T1 | Try now | Add the TXT record and resubmit |
| 2 | Ship a GitHub Action (`pinecrest/geocode-action`) listed in the Actions catalog | T4 | Try now | Scaffold the action from the Node SDK |
| 3 | Ask support which document satisfies verification | T10 | Try now | Reply to the rejection thread |
| 4 | Move docs off the current host | T1 | Dead | A docs migration for a listing is out of proportion to the goal |
| 5 | Partner with a logistics starter template to include Pinecrest | T6 | Needs research | Which templates have real usage |
| 6 | Publish a "geocode in CI" recipe on the docs site | T4 | Try now | Draft from the existing Node example |
| 7 | Contribute a geocoding step to a popular open-source TMS repo | T6 | Wild | Low odds, one afternoon |
| 8 | Pay for a featured placement | T7 | Dead | Marketplace sells no placements |
| 9 | Ask an existing customer to write about their CI setup | T6 | Try now | Ask the two customers already running it in CI |
| 10 | Answer the top three Stack Overflow questions on geocoding in Actions | T8 | Wild | One hour |
| 11 | List on the GitLab CI/CD catalog first | T7 | Needs research | Whether the audience uses GitLab |

## Committed

1. Verify with pinecrest.dev and resubmit. Owner: Ana. Quiver task "Add pinecrest.dev TXT record and resubmit Marketplace listing".
2. Ship `pinecrest/geocode-action` to the Actions catalog, which needs no verification. Owner: Wes. Quiver task "Scaffold geocode GitHub Action from Node SDK".

## Open decisions

1. Which angle do we take on the GitHub Marketplace listing? Recommend: verify-pinecrest-dev (try both; the action is cheap, but verification first).
