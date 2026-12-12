# Scorecard summary template

What every run prints at the end. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**. The whole summary is at most 250 words, without any JSON.

## Title block

- **Purpose:** tells the reader which period was saved and where.
- **Length:** 10 to 40 words.
- **Structure:** `# Scorecard: <period start> to <period end>`, then one line: "Saved to Quiver" with the snapshot id, "Replaced today's snapshot", "Saved to <file>", or "Not saved" with the reason.
- **Voice notes:** when nothing was saved, that is the first thing said.

## What was saved

- **Purpose:** the reader sees the size of it and the headline numbers.
- **Length:** 20 to 80 words.
- **Structure:** one line, "<found> of <all> numbers, in <sections>", then up to four bullets with a number, the period before and the target when there is one. The first bullet is always **Total company revenue**: the number, or "missing" with the reason, or "not collected" when the section is off. Revenue influenced by DevRel is only ever in a bullet that starts with "DevRel:".
- **Voice notes:** plain names ("Active developers"), not field names. No verdicts such as "strong" or "poor". Never add the two revenue numbers or call the influenced one "revenue" alone.

## What was filled in

- **Purpose:** the reader sees which gaps of the earlier snapshot are closed.
- **Length:** 5 to 50 words.
- **Structure:** one bullet per number that was missing in the earlier snapshot and is found now: the number, its value and the period before. Total company revenue is listed here too when it was one of them.
- **Voice notes:** leave the section out when the run filled no gaps in an earlier snapshot.

## What is missing

- **Purpose:** the reader knows what isn't there and what to do about it.
- **Length:** 0 to 100 words.
- **Structure:** one bullet per cause, with the numbers it affects and the one thing that would fix it. "Nothing." when all were found.
- **Voice notes:** never call a missing number 0. Group numbers that share a cause. Influenced revenue starts with "DevRel:" here too.

## The change that matters most

- **Purpose:** one thing to look at first.
- **Length:** 10 to 40 words.
- **Structure:** one sentence with the number, the change in percent (points for a percentage), the period before and this period. Never influenced revenue.
- **Voice notes:** what changed, not why. With nothing to compare, say so.

## Notes

- **Purpose:** what someone has to know or do next.
- **Length:** 0 to 120 words.
- **Structure:** bullets, only those that apply: changed definitions, past periods that were read today, a list the last snapshot had that couldn't be read, how many open deals have no amount, a refused save with the snapshot in the way, what a dashboard file replaces and leaves out, assumptions of an unattended run.
- **Voice notes:** leave the section out when nothing applies.

## Score

- **Purpose:** shows the check was done.
- **Length:** 5 to 15 words.
- **Structure:** `Score: <n>/10 against the <workspace | shipped> rubric`.
- **Voice notes:** nothing else on the line.

## Snapshot

- **Purpose:** keeps the numbers when the save was refused.
- **Length:** the JSON only.
- **Structure:** the `save_gtm_snapshot` arguments in a `json` code block.
- **Voice notes:** leave the section out unless nothing was saved and numbers were read. A saved run prints no JSON.
