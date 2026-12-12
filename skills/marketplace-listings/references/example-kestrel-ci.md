# Example: Marketplace listings for Kestrel CI

> Match its specificity (owners named, skipped options with reasons, one submit decision per recommended listing), not its channel mix, lengths or numbers.

Kestrel CI is an invented hosted build runner for monorepos. All marketplaces below are invented.

## Title block

# Marketplace listings: Kestrel CI

Audience: platform-engineers · 2026-11-24 · Owner: Ines Varga · Quiver: artifact "Marketplace listings: Kestrel CI 2026-11-24"

## 1. Where to be listed

Evidence: six research entries mention finding runners through the Runbook Exchange; two mention Orbit Extensions; one mentions the Cloudhaven marketplace. Competitor records show Bolt Runner on the Runbook Exchange and Orbit Extensions.

| Marketplace | Presence | Fit | Effort | Discovery | Sum | Evidence | Recommendation |
|---|---|---|---|---|---|---|---|
| Runbook Exchange | 5 | 5 | 3 | 4 | 17 | research entries 14, 19, 22, 27, 31, 33; Bolt Runner listed | list |
| Orbit Extensions | 3 | 4 | 4 | 3 | 14 | entries 19, 31; Bolt Runner listed | list |
| Cloudhaven marketplace | 1 | 4 | 1 | 4 | 10 | entry 27 only; Ines reports a security questionnaire and revenue share | skip |

### Skipped
- Cloudhaven marketplace: one mention in research and the highest effort. Recommend revisiting only if a customer asks for it by name.

## 2. Facts sheet

| Field | Value | Source |
|---|---|---|
| Name | Kestrel CI | context |
| One-line description | Run monorepo builds only for the packages a commit touches. | `positioningStatement` |
| Category | CI runner | `productCategory` |
| Pricing line | Free for public repos; Team from the pricing page | pricing page, checked by Ines |
| Supported platforms | Linux and macOS runners | docs |
| Support URL | https://kestrel.example/support | docs |
| Docs URL | https://kestrel.example/docs | docs |
| Changelog URL | https://kestrel.example/changelog | docs |
| Allowed claims | 1. Builds run per affected package. 2. Median cache restore 4 seconds on the Pinecrest case study. | `proofPoints` 2 and 5 |

## 3. Listings

### Runbook Exchange

Ines pasted one limit, the title (60 characters). Short and long description use the template defaults; tags and pricing text have no default. Each of those is marked unconfirmed.

| Field | Text | Count and limit | Status |
|---|---|---|---|
| Title | Kestrel CI: builds for the packages you changed | 47/60 | fits |
| Short description | Run monorepo builds only for the packages a commit touches, with cached restores. | 81/140 default | unconfirmed |
| Long description | Your monorepo rebuilds everything on every commit. Kestrel CI works out which packages a commit touches and runs only those builds. Cache restores take a median of 4 seconds in the Pinecrest case study. Set up takes one config file and works with the monorepo layouts the docs list. | 49 words; default 300 to 500 words (shortened in this example) | unconfirmed |
| Tags | monorepo, ci, build-cache | 3 tags; no limit given, no default | unconfirmed |
| Pricing text | Free for public repos. Team plan on the pricing page. | 53 characters; no limit given, no default | unconfirmed |
| Links | Support: https://kestrel.example/support; Docs: https://kestrel.example/docs | 2 links; no limit given, no default | unconfirmed |

| Screen | State shown | Caption |
|---|---|---|
| Run summary | three packages built, two skipped | Only affected packages build |
| Cache panel | restore time per run | Cache restores per run |

### Orbit Extensions

Ines has not pasted the form requirements, so title and both descriptions use the template defaults, tags, pricing text and links have no default, and every field is marked unconfirmed.

| Field | Text | Count and limit | Status |
|---|---|---|---|
| Title | Kestrel CI: affected-package builds for monorepos | 49/60 default | unconfirmed |
| Short description | Build only the packages each commit touches. | 44/140 default | unconfirmed |
| Long description | Your monorepo rebuilds everything on every commit. Kestrel CI works out which packages a commit touches and runs only those builds. Cache restores take a median of 4 seconds in the Pinecrest case study. Set up takes one config file and works with the monorepo layouts the docs list. | 49 words; default 300 to 500 words (shortened in this example) | unconfirmed |
| Tags | monorepo, ci, build-cache | 3 tags; no limit given, no default | unconfirmed |
| Pricing text | Free for public repos. Team plan on the pricing page. | 53 characters; no limit given, no default | unconfirmed |
| Links | Support: https://kestrel.example/support; Docs: https://kestrel.example/docs | 2 links; no limit given, no default | unconfirmed |

## 4. Existing listings

None.

## 5. Submission plan

| Marketplace | Submitter | Needed before submitting | Review path as given | Unknown |
|---|---|---|---|---|
| Runbook Exchange | Ines Varga | verified domain, two screenshots, support URL | review by the Exchange team, per Ines | review length, tag limit; whether the Pinecrest case study may be quoted on third-party listings |
| Orbit Extensions | Ines Varga | the form requirements, to check each field against | not given | every limit, review path and fee |

## Open decisions

1. Submit the Runbook Exchange listing as drafted? Recommend: yes, once Ines confirms the Pinecrest quote may be used.
2. Submit the Orbit Extensions listing as drafted? Recommend: yes, after Ines checks each field against the form; every limit is unconfirmed.
