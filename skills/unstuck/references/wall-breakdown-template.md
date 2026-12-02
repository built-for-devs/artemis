# Wall breakdown template

The skeleton every unstuck session fills. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The techniques are in `techniques.md`; the workflow is in `../SKILL.md`.

## Title block

- **Purpose:** tells a reader in one glance what wall was hit, what kind it is, and what it blocked.
- **Length:** 30 to 60 words.
- **Structure:** `# Wall: <one line>`, then `**Date:**`, `**Invoked by:**` (user or agent), `**Wall type:**` (assumption, framing, gatekeeper, tool, resource, physics), `**Goal it blocked:**`.
- **Voice notes:** the goal is the job the blocked step serves, not the step itself.

## The wall as stated

- **Purpose:** keeps the original claim, so the decompiling can be checked.
- **Length:** 10 to 80 words.
- **Structure:** the wall verbatim, then the attempts already made as a short list, then the source of the no.
- **Voice notes:** verbatim. "Everything" is never an attempts list.

## The wall decompiled

- **Purpose:** shows the wall without the word "impossible", at two altitudes.
- **Length:** 40 to 120 words.
- **Structure:** the restatement without "impossible", then `**One level up:**` (the job it serves) and `**One level down:**` (what literally fails, at which step).
- **Voice notes:** when a different altitude dissolves the wall, say so here and skip to Committed.

## Assumptions attacked

- **Purpose:** the autopsy, which kills most walls.
- **Length:** 60 to 200 words.
- **Structure:** a table:

  | Assumption | Verified fact or inherited belief | Source | Held or broke |
  |---|---|---|---|

- **Voice notes:** a belief is "verified" only with a source (Quiver context field, research entry, vendor doc, error output). Three to eight rows.

## Techniques run

- **Purpose:** which crowbars were used and why, for the pattern library.
- **Length:** 30 to 100 words.
- **Structure:** one line per technique: `T<n> <name>`: what it surfaced.
- **Voice notes:** T1 is always present; two or three more chosen by wall type.

## Angles

- **Purpose:** the full inventory, generated before any was judged.
- **Length:** 150 to 400 words.
- **Structure:** a numbered table:

  | # | Angle | Technique | Bucket (try now, needs research, wild, dead) | First action or reason it died |
  |---|---|---|---|---|

- **Voice notes:** at least ten in a user-invoked session, different in kind. A dead angle names the real constraint it violates.

## Committed

- **Purpose:** what happens next.
- **Length:** 40 to 150 words.
- **Structure:** one to three angles, each with a concrete next action, owner and the Quiver task link; or "Wall is load-bearing: rerouted goal to <X>" with what the rerouted goal looks like.
- **Voice notes:** a next action is a verb and an object a person can do this week ("Email the Stripe partner manager asking which API tier allows X"), not "explore options".

## Outcome

- **Purpose:** filled when the angle has been tried.
- **Length:** 0 to 100 words.
- **Structure:** did the angle work, and what was learned.
- **Voice notes:** leave out until the revisit.

## Open decisions

- **Purpose:** what a person has to choose.
- **Length:** 0 to 120 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer. The first is the `pick_one` angle decision, then any assumption from an unattended run that changes it.
- **Voice notes:** never pad it.
