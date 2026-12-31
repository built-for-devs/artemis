# Use case journeys template

The skeleton every run of this skill fills. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**. Tables can run long; the word ranges count prose only.

## Title block

- **Purpose:** tells a reader the product, the harvest and builds the maps came from, and the date.
- **Length:** 20 to 80 words.
- **Structure:** `# Use case journeys: <product>`, then one line: audience, harvest artifact link, patterns mapped (each number and name, then `(all <n>)` or `(<k> of <n>)`), builds artifact link or `not built`, products weighed, coding agents covered, date, Quiver artifact link.
- **Voice notes:** no tagline, no adjectives.

## 1. How to read a map

- **Purpose:** a reader who opens one map knows what the lanes, statuses and keys mean.
- **Length:** 60 to 150 words.
- **Structure:** four bullets: the two lanes (the developer, and the coding agent the developer drives; never the runtime agent); the header lines; the grid (one row per stage, in journey order, with the columns in section 4); the statuses `exists`, `partial`, `missing`, `unverified` and the evidence each carries.
- **Voice notes:** definitions only. Name the coding agents covered.

## 2. Evidence keys

- **Purpose:** every citation in the maps resolves to a source a reader can open.
- **Length:** 0 to 60 words of prose.
- **Structure:** a table of keys, then a table of builds:

  | Key | Source |
  |---|---|

  | Build | Pattern | Writeup |
  |---|---|---|

  Live checks list their URL, date and what the tool returned, with nothing filled in that it did not return. Without builds, the second table is one line: `No builds: needs only a build could show are unverified.`
- **Voice notes:** links, dates and short commit or version ids. No commentary.

## 3. What every pattern shares today

- **Purpose:** the shared baseline, so the maps cite it instead of repeating it.
- **Length:** 0 to 60 words of prose.
- **Structure:** a table, one row per surface (website, docs, console or dashboard, CLI, SDKs and integrations, MCP, support):

  | Surface | Developer | Coding agent |
  |---|---|---|

  Every cell holds needs with a status and evidence.
- **Voice notes:** what is there today, checked live where possible.

## 4. Maps

- **Purpose:** for each pattern, what a developer and their coding agent need at each stage, and what is there today.
- **Length:** 150 to 400 words of prose per map, outside the tables.
- **Structure:** one subsection per pattern mapped, `### P<n>. <pattern>`, in the harvest's order and with the harvest's number and name. Each has a header table, then the grid.

  Header, these lines in order, every one in every map:

  | | |
  |---|---|
  | Scenario | the lead row and one or two supporting rows, with who, which sites or systems, what moves, volume and cadence, today's stack, who waits on the result, and the constraint |
  | Starting points | each starting point with its count and rows; each row sourced, `Likely: <state>; <basis>` or `Unsure` with what was checked |
  | Developer | role, stack, experience |
  | Environment | where the code runs, who is present, existing tools |
  | Job to be done | one sentence |
  | Entry path | the surfaces the developer and the coding agent enter through |
  | Product fit | one line per product weighed: `fits`, `partial` or `no`, with the reason and evidence |
  | Harvest rows | the rows the map draws on, by `#N` |
  | Builds | the builds that tested the pattern, or `not built` |

  Grid, one row per stage:

  | Stage | Milestone | Developer thinks and asks | Developer needs | Coding agent needs | Friction | External touchpoints |
  |---|---|---|---|---|---|---|

  Write **Thinks:** and **Asks:** in the thoughts cell. When starting points change what is asked or needed, split First Impression and Onboarding Setup with one italic label per starting point (`*Switching from another vendor:*`); starting points that ask the same thing at that stage share one label that names them all. Each need is `Surface: need [status] (evidence)`. Each friction entry is `<Severity> G<n>` with its tracker link.
- **Voice notes:** thoughts in first person, in the scenario's voice and the source's words. Needs and friction are facts with evidence. People by role, never by name.

## 5. Rollup

- **Purpose:** one ranked list of every gap, so the team decides what to build.
- **Length:** 40 to 200 words of prose.
- **Structure:** one line on the ranking rule, then the gap table:

  | Rank | Gap | Surface | Stage | Severity | Patterns | Evidence | Owner |
  |---|---|---|---|---|---|---|---|

  Rows are in rank order. The Gap cell starts with the gap's ID, `G<n>.`, which matches the rank only in a product's first report: later runs keep the ID and move the rank (`references/method.md`, Gap IDs).

  When a gap has closed, the Closed gaps table follows, and an in-place update keeps its rows. Leave it out when none has:

  | Closed gap | Surface | Closed on | Last decision | Evidence |
  |---|---|---|---|---|

  Closed gap holds the ID and the cause, as the gap table had them. Last decision is the ID of the newest decision on the gap when it closed, or `none`. The row stays when the gap returns to the gap table.

  Then three subsections:

  - `### The first ten, as fixes`: a table `| Rank | Fix | Unblocks | Cost seen | Owner |`, up to ten rows. Fix starts with the gap's ID. A fix with an open task names the task.
  - `### Gaps per surface`: a table `| Surface | Gaps |`.
  - `### Where the coding agent lane breaks first`: a numbered list of three to five walls in rank order, then one line on what works today.
- **Voice notes:** Gap is one line with the cause and what was seen. Owner is a suggestion.

## 6. Coverage and limits

- **Purpose:** a reader judges what the maps rest on and what they could not check.
- **Length:** 40 to 150 words.
- **Structure:** patterns mapped; rows researched for starting points (sourced, likely, unsure); builds read, and the coding agent each used when the builds record it; live checks run and the tool; tracker searched or not; what was `unverified` and why; on a rerun, changed statuses, new gaps and closed gaps, by ID; builds made from another harvest; fixes already asked about, with the decision's status and answer.
- **Voice notes:** counts and plain limits. No apology.

## Open decisions

- **Purpose:** what a person has to choose before this deliverable is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer.
- **Voice notes:** leave the section out when nothing is open. Never pad it.
