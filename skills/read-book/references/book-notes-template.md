# Book notes template

The skeleton the aggregated notes fill, whichever mode ran. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The per-chapter shapes for each mode are in `output-modes.md`; ingestion per source is in `sources.md`.

## Metadata block

- **Purpose:** makes the notes findable and compatible with the second-brain `raw/` format.
- **Length:** 7 to 9 lines.
- **Structure:** `source`, `captured`, `type: book`, `book_title`, `author`, `mode`, `chunks`, `chunking`, one per line, then `# <title> by <author>`.
- **Voice notes:** values only.

## 1. TL;DR

- **Purpose:** the reader knows what the book argues in one read.
- **Length:** 40 to 90 words.
- **Structure:** two or three sentences.
- **Voice notes:** the author's argument, not a review of it.

## 2. Key takeaways

- **Purpose:** the ideas worth acting on or remembering.
- **Length:** 3 to 7 numbered items, 15 to 50 words each.
- **Structure:** numbered list; each item names the chapter it comes from.
- **Voice notes:** named frameworks by their author's name for them.

## 3. Chapter notes

- **Purpose:** the reference the person searches when they return to the book.
- **Length:** 8 to 15 lines per 30 pages of book.
- **Structure:** one `### Chapter <N>: <title>` per chunk, in the mode's shape from `output-modes.md` (notes: TL;DR, key concepts, quotes, action items, frameworks; quotes mode: quotes only; study mode adds Q&A cards; summary mode leaves this section out). A skipped chunk gets one line saying why.
- **Voice notes:** quotes verbatim with page numbers; names, numbers and dates kept.

## 4. Study cards (study mode only)

- **Purpose:** spaced-repetition review.
- **Length:** 10 to 20 cards.
- **Structure:** a table: `# | Question | Answer | Chapter`.
- **Voice notes:** one fact or idea per card.

## 5. Cross-references (suggested for wiki)

- **Purpose:** starting points for `/sb compile`, not applied here.
- **Length:** 2 to 8 bullets.
- **Structure:** `Could connect to [[Page]] (per Chapter N ...)`.
- **Voice notes:** advisory; never claims a link was made.
