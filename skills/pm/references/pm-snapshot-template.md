# PM snapshot template

The skeleton for `status` and `weekly` snapshots, and the move list `triage`, `next` and `unblock` print. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The columns and Eisenhower quadrants are in `methodology.md`.

## Title block

- **Purpose:** a reader picking this up cold knows which board, which mode and as of when.
- **Length:** 10 to 30 words.
- **Structure:** `# <Board>: <Status | Weekly> as of <YYYY-MM-DD>`, then one line naming the sources read (Quiver tasks, tracker name or "no tracker connected").
- **Voice notes:** no adjectives.

## 1. Headline

- **Purpose:** the one thing to know: what shipped, or what is at risk.
- **Length:** 15 to 40 words.
- **Structure:** one bolded sentence.
- **Voice notes:** specific ("Shipped the pricing page"), never "made progress on".

## 2. Shipped

- **Purpose:** makes finished work visible without a meeting.
- **Length:** 1 to 10 bullets.
- **Structure:** `**Shipped:** N cards`, then one bullet per card: title, who, link.
- **Voice notes:** cards in `review` are listed as "in review", not shipped.

## 3. In progress

- **Purpose:** what is moving and who owns it.
- **Length:** 1 to 8 bullets.
- **Structure:** `**In progress:** N cards (WIP limit <n>)`, then `<card>, <who>, <what is left>`. A WIP limit exceeded is flagged on the first line.
- **Voice notes:** every bullet has a subject.

## 4. Review/Blocked

- **Purpose:** the reader can act on each blocker.
- **Length:** 0 to 8 bullets.
- **Structure:** `**Review/Blocked:** N cards`, then `<card>, blocked on <named person, team or dependency>`, with the suggested move from `unblock` when run.
- **Voice notes:** "blocked" alone is never enough; the blocker is named.

## 5. Up next

- **Purpose:** what gets pulled next and why.
- **Length:** 2 to 5 bullets.
- **Structure:** top items from Ready, each with its Eisenhower quadrant (Q1 or Q2) and due date.
- **Voice notes:** Q1 first, then Q2.

## 6. Cross-board read (weekly only)

- **Purpose:** where momentum and drift are across campaigns or the tracker and Quiver.
- **Length:** 40 to 120 words.
- **Structure:** one line per board or campaign: shipped count, blocked count, momentum or drift in a clause.
- **Voice notes:** facts from the board, not impressions.

## 7. Plan (weekly only)

- **Purpose:** the three to five Q2 items pulled into In Progress for the coming week.
- **Length:** 3 to 5 bullets.
- **Structure:** numbered items, each `<card>, <owner>, <why now>`.
- **Voice notes:** never more items than the WIP limit leaves room for.

## 8. Open question

- **Purpose:** the one answer that would unblock momentum.
- **Length:** 10 to 40 words.
- **Structure:** one bolded line, addressed to a named person.
- **Voice notes:** a question, not a status.

## 9. Moves

- **Purpose:** the person confirms which moves to apply.
- **Length:** 0 to 15 rows.
- **Structure:** a numbered table: `# | Card | From | To | Why | Where applied (Quiver or tracker, by the person)`.
- **Voice notes:** a Q4 archive and every tracker move say "by the person"; nothing in the table has been applied until the person confirms.
