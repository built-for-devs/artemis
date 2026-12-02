# Example: Book notes for "The Patient Engineer"

> Match its specificity (verbatim quotes with pages, frameworks by name, concrete action items, skips explained), not its book, chapters or lengths.

One finished `notes` run, filled to `book-notes-template.md`, on an invented book: "The Patient Engineer" by Halvard Ruud, 214 pages, a PDF with bookmarks.

source: ~/Downloads/patient-engineer.pdf
captured: 2026-11-08
type: book
book_title: The Patient Engineer
author: Halvard Ruud
mode: notes
chunks: 9
chunking: by-chapter

# The Patient Engineer by Halvard Ruud

## 1. TL;DR

Ruud argues that developer tools win on the second week, not the first hour: teams adopt what keeps working after the demo glow fades. He builds the case from twelve tool migrations he led and proposes the "Week Two Test" as the measure to design for.

## 2. Key takeaways

1. The Week Two Test: ask what a developer does on day eight that they could not do on day one (Chapter 2).
2. Documentation debt compounds faster than code debt because nobody owns the interest (Chapter 4).
3. Migration guides beat comparison pages for teams already on a competitor (Chapter 6).
4. The "boring default": ship one configuration that works for 80% of teams and hide the rest (Chapter 7).

## 3. Chapter notes

### Chapter 1: The Demo Glow

**TL;DR**: First impressions overstate adoption. Of the twelve migrations, five tools that won the evaluation were dropped within a quarter.

**Key concepts**:
- **Demo glow**: the gap between evaluation enthusiasm and day-eight use.
- **Evaluation theatre**: proofs of concept built to impress the buyer, not the team that inherits them.

**Quotes worth keeping**:
> "Nobody churns in the demo." (p. 9)

**Action items / Implications**:
- Ask evaluators what they will do with the tool in week two, not what impressed them.

### Chapter 2: The Week Two Test

**TL;DR**: Defines the test and scores the twelve tools on it; the seven survivors all passed.

**Key concepts**:
- **Week Two Test**: one task a developer can do on day eight that they could not on day one.
- **Return trigger**: the event that brings a developer back without a reminder.

**Quotes worth keeping**:
> "Design for the eighth day, and the first day takes care of itself." (p. 31)

**Action items / Implications**:
- Write the day-eight task for the product and check onboarding leads to it.

### Chapter 3: Acknowledgements and method

Skipped: front matter on interview method, no claims to extract (pp. 41 to 46).

(Chapters 4 to 9 follow in the same shape.)

## 5. Cross-references (suggested for wiki)

- Could connect to [[Developer Onboarding]] (per Chapter 2 on the Week Two Test)
- Could connect to [[Documentation Strategy]] (per Chapter 4 on documentation debt)

Score: 18/20 (9.0/10). Shape: strong on quotes and frameworks; chapter 8's notes run thin for its 30 pages, so density is the dimension to fix first.
