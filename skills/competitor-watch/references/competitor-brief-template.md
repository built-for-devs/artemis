# Competitor brief template

The skeleton every run of `competitor-watch` fills. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do).

## Title block

- **Purpose:** tells a reader in one glance which competitors, which window and where the evidence lives.
- **Length:** 20 to 40 words.
- **Structure:** `# Competitor brief: <competitors or "all watched">`, then one line: audience slug, window (start to end date), date written, owner, Quiver artifact link.
- **Voice notes:** no tagline, no adjectives, no count of "exciting" anything.

## 1. What needs a response

- **Purpose:** the head of marketing or product marketing reads this to know whether to open the rest. Decision-makers stop here when the answer is none.
- **Length:** 30 to 90 words.
- **Structure:** one paragraph. First sentence: the number of changes at or above the threshold and the number of responses proposed. Then one sentence per response naming competitor, change and the proposed action.
- **Voice notes:** must name the competitor and the change in plain words; must state "no response needed" when that is true, and the number of new baselines when there are any ("No response needed. One new baseline: Signalpost."); must not summarise changes that scored below the threshold.

## 2. Changes

- **Purpose:** the product marketer checks each change against its source and decides whether the score is right.
- **Length:** 60 to 400 words across the table, plus 0 to 25 words of note per row.
- **Structure:** a table, one row per change at or above the threshold, sorted by significance then date. When no change reaches the threshold, one line says so in place of the table:

  | # | Competitor | Change | Type | Evidence grade | Source | Observed | Captured | Significance | Anchor |
  |---|---|---|---|---|---|---|---|---|---|

  `Anchor` names the exact messaging pillar, differentiator, objection, switching dynamic or proof point and the audience slug.
- **Voice notes:** one fact per row; the Change cell states what is different, in the competitor's terms with their numbers quoted exactly; must not carry opinion or "this means"; every Source cell is a URL.

## New baselines (only when a competitor has no baseline)

- **Purpose:** gives a competitor with no Quiver scan and no saved baseline a starting point, so the next run can report changes against it. Sits between "2. Changes" and "3. Reading against our positioning".
- **Length:** 120 to 300 words per baseline.
- **Structure:** one block per new competitor, headed `### <competitor name>`, with these lines in order:
  - **What it says it is** (its own words, quoted, with the page URL).
  - **How it works.**
  - **What it measures** (what it charges for or reports on).
  - **Proof** (customers and figures it names, quoted).
  - **What it doesn't say** (on the pages that were read).
  - **Against our context** (the named pillar, differentiator, objection or learning it touches, and how).
  - **Watch next time.**
  - **Read** (each URL, plain or rendered, and the date read).
- **Voice notes:** a baseline is not a change: it has no score and no response, and it never appears in the Changes table; quote, don't paraphrase, what the competitor says; leave the section out when no competitor is new, or when no page of a new one was read.

## 3. Reading against our positioning

- **Purpose:** the owner of the claim reads this to see what the change does to what the workspace says.
- **Length:** 100 to 350 words.
- **Structure:** one short block per row that scored 3 or more, headed by the row number. When no row did, one line says so:
  - **What they say** (their wording, quoted).
  - **What we say** (our claim, quoted from context or a live page, with the page URL).
  - **What differs** (one or two sentences naming the audience affected and the journey stage).
- **Voice notes:** must quote both sides; must say where the change does not touch our claim; must not predict what the competitor will do next.

## 4. Responses

- **Purpose:** the person who answers the decisions sees what yes would start and who does the work.
- **Length:** 40 to 200 words across the table.
- **Structure:** a table, one row per response, matching the Decisions block. When there is none, one line says "No responses.":

  | Decision | Change # | Response | Skill that does it | Owner | Output | Due |
  |---|---|---|---|---|---|---|

- **Voice notes:** a response is a drafted artifact or a changed page, never "monitor"; the Owner is a named person or role in the workspace; the Due is a date.

## 5. Held back

- **Purpose:** shows what was seen and not escalated, so a reader can overrule a score.
- **Length:** 0 to 150 words.
- **Structure:** a table:

  | Competitor | Change | Evidence grade | Significance | Reason held |
  |---|---|---|---|---|

- **Voice notes:** one line per change; the reason names the missing anchor, the evidence grade or the audience gap; omit the section when nothing was held back.

## 6. Coverage

- **Purpose:** tells the reader what the brief could not see.
- **Length:** 30 to 150 words.
- **Structure:** a table, one row per competitor:

  | Competitor | Window | Newest scan | Scan decision | Pages read in session | Not covered |
  |---|---|---|---|---|---|

  `Window` is `baseline` for a new competitor, or `baseline pending` when none of its pages was read. `Scan decision` is `none needed`, the state of the scan question (`asked today`, `waiting for an answer, asked <date>`, `declined <date>`, `tried <date>, failed: <error>`, `not asked: this session can't read earlier questions`), or `can't scan: <reason>` (no AI model connected, scanning off). `Pages read in session` names the reader and the read (`fetch, plain` or `browser, rendered`) and what the pages were compared with (the scan or the saved baseline, with its date), or `no`. `Not covered` names each page that was not read and why (`404`, `blocked`, `redirected to the homepage`, `no fetch tool or browser adapter`, or the state of the Browserbase question in the same words), and says `plain read not made: no fetch tool` when only the browser read the pages.

  Then one line naming what Treg or another tool would add, when relevant.
- **Voice notes:** must say which scans were stale, which scan and read decisions are pending and why a scan could not run; must say which pages were read in the session and which could not be read; must not claim coverage of a surface that was not read.

## Open decisions

- **Purpose:** what a person has to choose before this brief is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer.
- **Voice notes:** leave the section out when nothing is open. Never pad it.
