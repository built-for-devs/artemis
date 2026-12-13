# Social week template

The skeleton every run of `artemis:social-pipeline` fills. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**.

## Title block

- **Purpose:** tells a reader which week, which audience and which platforms this batch covers, and who owns it.
- **Length:** 20 to 40 words.
- **Structure:** `# Social week: <audience> <Monday date>`, then one line: platforms, post count per platform, timezone, owner, Quiver artifact link, rubric score.
- **Voice notes:** no tagline, no adjectives.

## 1. Week plan

- **Purpose:** the approver sees every post in the week on one screen and checks the mix and the sources.
- **Length:** 80 to 200 words plus the table.
- **Structure:** one line stating the count of announce and promoting posts against the mix rule, then a table:

  | Post id | Day and time | Slot basis | Platform | Type | Angle | Source | Hypothesis tested |
  |---|---|---|---|---|---|---|---|

- **Voice notes:** the Source column holds a link or a Quiver id, never "team idea". Slot basis is filled on every row: the metric that picked the slot, or "proposed, no history". "Hypothesis tested" says "none" when none.

## 2. Drafts

- **Purpose:** the approver reads the exact text that would go out and approves or rejects it.
- **Length:** per post, within the platform limit; section total 300 to 1,800 words.
- **Structure:** for each post, in slot order: a heading `### p1 · LinkedIn · Tue 1 Dec 09:00 UTC`, the post text in a block quote, the link line with UTMs, a line with the character count against the platform limit, then the claims table:

  | Claim | Source |
  |---|---|

- **Voice notes:** brand voice from `brandVoice`; no word from `wordsToAvoid`; one link; no closing aphorism; no em dashes.

## 3. Skipped options

- **Purpose:** shows the approver which angles were dropped and why, so a rejection of the plan does not repeat them.
- **Length:** 40 to 150 words.
- **Structure:** a table:

  | Option | Reason skipped | Evidence |
  |---|---|---|

- **Voice notes:** reasons are specific ("duplicates p2", "learning L-14 says this angle drew no replies"), never "not a fit".

## 4. Coverage

- **Purpose:** the approver sees what the run read and what it lacked.
- **Length:** 20 to 60 words.
- **Structure:** one line listing Quiver reads, then one line listing missing inputs (no metrics history, empty calendar slots).
- **Voice notes:** facts only.

## Open decisions

- **Purpose:** what a person has to choose before the batch is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per post, each with the recommended answer. When the requested week had passed, one line summarises the shift to the new dates. It is not a separate question: each post's `yes_no` decision carries its new slot.
- **Voice notes:** leave the section out when nothing is open. Never pad it.
