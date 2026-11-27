# Example: Content strategy for Stackdock

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Fictional workspace: Stackdock, a preview-environment tool for backend teams at Series A and B companies.

## Title block

# Content strategy: Stackdock developer blog

Audience: backend-leads · Goal: leads from search · 2026-11-24 · Owner: Ines Calloway · Quiver: "Content strategy: Stackdock developer blog 2026-11-24"

## 1. Goal and constraints

Goal: demo requests from engineers searching for preview environments.

| Constraint | Value | Source |
|---|---|---|
| Writers | 1 staff writer, 1 engineer 4 hours per week | person, 2026-11-24 |
| Formats | written, short video | person |
| CMS | Markdown in the docs repo | context |

## 2. Content pillars

| Pillar | Why (customer evidence) | Subtopic clusters | Connection to the product | Buyer stages covered |
|---|---|---|---|---|
| Preview environments | 6 of 9 interviews: "staging is always broken" (research entry "Backend lead interviews") | setup, cost, data seeding | the product | awareness, decision |
| Review workflow | customerLanguage: "waiting on someone else's branch" | pull request flow, QA handoff | integration with GitHub | consideration |
| Environment cost | quote from list_quotes (Q-14) | idle teardown, sizing | pricing model | decision |

Skipped: a "platform engineering" pillar. Reason: no interview names it, and the keyword source is not connected.

## 3. Priority topics

| Topic | S/Sh | Type | Keyword | Stage | Impact | Fit | Search | Resources | Score | Why |
|---|---|---|---|---|---|---|---|---|---|---|
| Why staging breaks for a team of 15 | both | thought leadership | not collected | awareness | 9 | 9 | n/a | 7 | 8.5 | interviews |
| Seed a preview database without production data | searchable | how-to | not collected | consideration | 8 | 8 | n/a | 5 | 7.4 | support tickets |
| Idle teardown rules that cut spend | searchable | use case | not collected | decision | 7 | 8 | n/a | 6 | 7.1 | Q-14 |

Score uses 40, 30, 20, 10 weights; search potential is n/a because no keyword source is connected, so its weight is redistributed pro rata.

## 4. Topic cluster map

| Pillar | Hub page | Spokes | Internal links |
|---|---|---|---|
| Preview environments | "Preview environments guide" | 8 listed in the artifact | each spoke to hub; hub to demo page |

## 5. Calendar and owners

Split: 60 searchable, 30 shareable, 10 experimental. Kept as the starting ratio; the blog is new.

| Week | Piece | Format | Owner | Distribution cuts planned |
|---|---|---|---|---|
| 1 | Why staging breaks | long post | Ines Calloway | thread, newsletter item |
| 3 | Seed a preview database | how-to | Tomas Reyes (engineer) | docs link, forum answer |

## 6. Distribution

| Flagship | Owned | Rented | Borrowed | Cuts |
|---|---|---|---|---|
| Why staging breaks | blog, newsletter | LinkedIn, X | two backend newsletters (not contacted) | 5 pull quotes, 1 clip |

## 7. Measures

| Measure | Source | Baseline | Review date |
|---|---|---|---|
| Demo requests from blog | analytics | not collected (no analytics adapter) | 2027-02-24 |

## Open decisions

1. Approve the 3 pillars and the top 5 topics? Recommend: yes.
2. Connect analytics and a keyword source so section 3 and 7 can fill? Recommend: yes; skipped option: guessing volumes.
