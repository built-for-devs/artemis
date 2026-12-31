# Use case builds template

The skeleton every run of this skill fills. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**. Tables can run long; the word ranges count prose only.

## Title block

- **Purpose:** tells a reader the product, the harvest the builds came from and the date.
- **Length:** 20 to 40 words.
- **Structure:** `# Use case builds: <product>`, then one line: audience, harvest artifact link, repository, period, Quiver artifact link.
- **Voice notes:** no tagline, no adjectives.

## 1. What we built

- **Purpose:** a reader sees every build and its result in one table.
- **Length:** 40 to 120 words.
- **Structure:** a table:

  | Build | Pattern | Harvest row | Products used | Status | Result |
  |---|---|---|---|---|---|

- **Voice notes:** Result is one line of fact: what worked and what didn't. Status is `done`, `blocked`, `planned` (plan-and-triage mode, not built) or `triaged from <file>`; a planned build's Result says "not built: no shell".

## 2. Builds

- **Purpose:** an engineer or product owner reads one build without opening the repository.
- **Length:** 100 to 250 words per build.
- **Structure:** one subsection per build, `### <nn> <build name>`, with these lines in order, every one in every build:

  - **Original:** what the original team does, with the harvest row.
  - **Rebuild:** what this build does instead.
  - **Product surfaces:** the product's APIs, SDKs, CLI or hosted features the build uses.
  - **Working means:** the concrete checks that pass when the build works.
  - **Out of scope:** what the build leaves out and why.
  - **What worked:** results against "Working means"; `not built` for a planned build.
  - **What broke:** with issue links; `not built` for a planned build.
  - **Files:** its `README.md` and `FRICTION.md`.

- **Voice notes:** facts with the exact error where one matters. No adjectives about the product. "Product surfaces", "Working means" and "Out of scope" are written before the build runs and are never left out, planned builds included.

## 3. Hiccups

- **Purpose:** the team sees every problem hit across builds and where each went.
- **Length:** 0 to 80 words of prose.
- **Structure:** a table:

  | When | What happened | Product or setup | Next |
  |---|---|---|---|

- **Voice notes:** setup problems stay in this table and nowhere else.

## 4. Product problems

- **Purpose:** the product owner sees each confirmed product problem and its tracker state.
- **Length:** 40 to 150 words.
- **Structure:** a table:

  | Problem | Builds | Severity | Tracker match | Status | dx-notes decision |
  |---|---|---|---|---|---|

  Tracker match is an issue link or `none`. Status is open, closed, regression candidate or new.
- **Voice notes:** a problem names a cause, confirmed with the exact call and response.

## 5. Fit by pattern

- **Purpose:** the person deciding where to sell sees, per pattern, whether the product does the job today.
- **Length:** 60 to 200 words.
- **Structure:** a table:

  | Pattern | Works | Works with a workaround | Blocked by | Evidence |
  |---|---|---|---|---|

- **Voice notes:** from the builds only. A pattern not built says "not built".

## 6. Coverage

- **Purpose:** a reader judges how much the builds tested.
- **Length:** 40 to 120 words.
- **Structure:** builds run, friction events logged (product, setup, works), tracker queried or not, secret scan result (values checked, scanner used, hits, and any key found, rotated and removed), hypotheses touched.
- **Voice notes:** counts only.

## Open decisions

- **Purpose:** what a person has to choose before this deliverable is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer.
- **Voice notes:** leave the section out when nothing is open. Never pad it.
