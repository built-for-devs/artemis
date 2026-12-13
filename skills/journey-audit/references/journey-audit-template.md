# Journey audit template

The skeleton every run of this skill fills. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do).

## Title block

- **Purpose:** tells a reader in one glance what was walked, for whom and when.
- **Length:** 20 to 40 words.
- **Structure:** `# Journey audit: <product>`, then one line: audience, date, walker, Quiver artifact link.
- **Voice notes:** no tagline, no adjectives.

## 1. Summary

- **Purpose:** the product owner decides what to fix first.
- **Length:** 120 to 220 words.
- **Structure:** a table, then a short paragraph.

  | Stage | Time | Status | Worst friction |
  |---|---|---|---|

  Status is one of: walked, stopped, seeded, not walked. The paragraph states total time to first value (or its step count and waits when the walk had no clock), the claim it was measured against, and the single biggest cause of lost time.
- **Voice notes:** numbers first. No "overall the experience was". Name the page or screen, not "the signup experience".

## 2. Walk setup

- **Purpose:** a reader can repeat the walk and get comparable times.
- **Length:** 60 to 150 words.
- **Structure:** a table.

  | Item | Value |
  |---|---|

  Rows: walker brief (one line), first job, start URL, account state, browser tool, product version or build date, date.
- **Voice notes:** state what the walker could not know. Do not describe the tool.

## 3. Stages

- **Purpose:** the owner of each stage sees what happened step by step.
- **Length:** 70 to 140 words per walked, stopped or seeded stage, seven stages, in the journey order. A not-walked stage is exempt: its section is one line.
- **Structure:** for each of the seven stages an H3 in one of these forms. Every stage states its own start and stop events from `references/method.md`, Adoption, Expansion and Advocacy included.
  - Walked: `### Adoption (start: <start event>; stop: <stop event>; <mm:ss, or not timed: n steps, n waits>)`, then the table.
  - Stopped: `### First Value (start: <start event>; stop: <stop event>; <mm:ss or not timed: n steps, n waits>, stopped)`, then the table, ending at the Blocker.
  - Seeded: `### Adoption (start: <start event>; stop: <stop event>; <mm:ss or not timed: n steps, n waits>, seeded)`, then the table.
  - Not walked: `### Expansion (start: Adoption stop; stop: next tier cost and limits stated; not walked)`, then one line saying why, such as "Not walked: First Value stopped and no account was supplied." No table.

  The table for the first three forms:

  | Step | Clock | What happened | Evidence |
  |---|---|---|---|

  Evidence is a screenshot reference, a URL or quoted text.
- **Voice notes:** past tense, what the walker did and saw. A stage with no friction still lists its steps and times.

## 4. Claims against measurements

- **Purpose:** marketing and product see where a public claim and the walk disagree.
- **Length:** 40 to 150 words.
- **Structure:** a table.

  | Claim | Source | Start and stop events | Measured | Match |
  |---|---|---|---|---|

  Measured is the time, or `not timed: <n> steps, <n> waits` when the walk had no clock. Match is yes, no or not measurable. Source is the proof point or page.
- **Voice notes:** leave the section out when context holds no measurable claim, and say so in one line.

## 5. Friction log

- **Purpose:** the full record, so fixes outside the top five are not lost.
- **Length:** one row per entry; each cell under 40 words.
- **Structure:** a table.

  | # | Stage | Location | Severity | What happened | Likely cause | Evidence | Minutes lost |
  |---|---|---|---|---|---|---|---|

- **Voice notes:** What happened opens with verbatim screen text in quotation marks, then what went wrong, in every row; for something missing, quote the text that is there instead (the nearest heading or button), then `missing: <expected element>`. When the screen shows no text (a silent hang, a blank page, a wait with no progress shown), write `no on-screen text: <what was seen>`, and the Evidence cell must include a screenshot reference or the timing. Evidence is the full URL and the call that showed it, plus the screenshot reference when one was taken (`https://example.com/docs (read; screenshot shot-04)`), in every row. Likely cause begins with "Hypothesis:".

## 6. Top fixes

- **Purpose:** the owner turns each row into a task.
- **Length:** at most five rows; 80 to 250 words in all.
- **Structure:** a table.

  | Rank | Fix | Stage | Owner | Effort | Time it removes | Friction entries |
  |---|---|---|---|---|---|---|

- **Voice notes:** each Fix starts with a verb and names the page or screen.

## 7. Not walked

- **Purpose:** a reader knows what the audit did not cover and what would unlock it.
- **Length:** 0 to 120 words.
- **Structure:** a table.

  | Stage or step | Reason | What would unlock it |
  |---|---|---|

- **Voice notes:** leave the section out when every stage was walked.

## Open decisions

- **Purpose:** what a person has to choose before this deliverable is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer. One line per top fix: "Create a task to <fix>? Recommend: yes."
- **Voice notes:** leave the section out when nothing is open. Never pad it.
