# Brain query template

The skeleton every `query` answer fills, in the vault's `outputs/` file and in the Quiver artifact when shared. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The vault's own schema is in `<vault>/CLAUDE.md`, falling back to `schema.md`.

## Title block

- **Purpose:** names the question and when it was asked, so a repeat question finds this answer.
- **Length:** 10 to 30 words.
- **Structure:** `# <question>`, then one line: date, vault path, and the earlier answer to the same question (title and date) when one exists.
- **Voice notes:** the question as the person asked it.

## 1. Answer

- **Purpose:** the person gets the answer the vault supports.
- **Length:** 80 to 400 words.
- **Structure:** paragraphs or bullets; every claim cites a wiki page as `Per [[Page Name]]`.
- **Voice notes:** only what the wiki and raw files say. No outside facts, no filler.

## 2. Contradictions

- **Purpose:** the person sees where the vault disagrees with itself.
- **Length:** 0 to 120 words.
- **Structure:** one bullet per conflict: the two pages and the two claims. "None found" when there are none.
- **Voice notes:** both sides stated; no side picked silently.

## 3. Gaps

- **Purpose:** what the vault does not answer, and how to fill it.
- **Length:** 0 to 100 words.
- **Structure:** bullets, each naming the missing piece and the route (`deep-research` for outside sources, `capture` for a source the person has).
- **Voice notes:** "the vault does not say" is a valid answer.

## 4. Pages consulted

- **Purpose:** the person can check every source.
- **Length:** a list of 1 to 20 entries.
- **Structure:** a table: `Page | Hops from INDEX | Used for`.
- **Voice notes:** list only pages actually read.
