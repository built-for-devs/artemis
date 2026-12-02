---
name: read-book
description: "When the person wants structured notes from a book or long document: a PDF, EPUB, MOBI, markdown or text file, pasted text, or a URL to a public-domain work, read chapter by chapter into TL;DRs, key concepts, verbatim quotes, action items and named frameworks. Four modes: notes (default), summary, quotes, study. Also use when they say '/read-book', 'read this book', 'extract notes from this PDF', 'what's in this book', 'summarize this ebook', 'pull quotes from this', or the casual 'skim this pdf for me and tell me the good parts'. For a video or recording, see watch-video. For a customer call or interview transcript, see research-ingest."
metadata:
  version: "0.1.0"
  artemis-inputs: "book file, pasted text or URL, mode (notes, summary, quotes, study)"
  artemis-reads: "none"
  artemis-pulls: "artifacts"
  artemis-writes: "artifact"
  artemis-adapters: "none"
  artemis-output-type: "book-notes"
  artemis-public: "false"
  artemis-decision: "none"
  artemis-source: "coreyhaines31/makerskills skills/read-book @1868b81"
  artemis-license: "MIT"
---

# Read a book

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/read-book`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published.

Load `artemis:conventions` first.

Sibling to `watch-video`. Same content-consumption pattern: ingest → chunk → extract → optionally capture to second-brain.

## Intake

Needs a shell for EPUB, MOBI and scanned PDFs (`pandoc`, `ebook-convert`, `ocrmypdf`): Claude Code or Cowork. PDFs, text, pasted text and public-domain URLs work in any Claude session.

1. **Connection.** `get_context`, reading no fields. Stop on the conventions errors.
2. **Lists.** `list_artifacts` for earlier notes on the same book (type `other`, tagged `read-book`), so a rerun in another mode builds on them instead of reading the book again.
3. **Memory.** `recall(query: "book notes", scope: "me")` when the memory tools exist, for the person's preferred mode and length.
4. **Rubric.** Look up the workspace rubric for `book-notes` (conventions, section 5). When there is none, offer the shipped one in `references/book-notes-rubric.md`.
5. **Questions.** Only the source when none is given, the type when the extension is ambiguous, and the mode when the book is over 200 pages and none was named.

Where the method says to write `chunks.json`, per-chunk notes and `notes.md` under `~/Documents/books/`, keep the chunking plan and the per-chunk notes in the session and save the aggregated notes once to Quiver (see Output). Writing to the second-brain vault stays as published: ask first, and write only on a yes.

## Step 1 — Parse input

Accept:
- **PDF**: file path (Claude reads PDFs natively in chunks via `Read pages:"X-Y"`)
- **EPUB / MOBI**: file path (needs `pandoc` or `ebook-convert` to extract — see `references/sources.md`)
- **Markdown / .txt**: file path (read directly)
- **Pasted text**: just use what was pasted
- **URL** to public-domain text: `WebFetch` (Project Gutenberg, archive.org, etc.)

Detect type from file extension. If ambiguous, ask.

## Step 2 — Parse mode

| Invocation | Mode | What you get |
|---|---|---|
| `/read-book <input>` | **notes** (default) | Chapter-by-chapter: TL;DR + key concepts + quotes + action items + frameworks |
| `/read-book <input> summary` | summary | Whole-book TL;DR (1 paragraph) + 3–5 key takeaways + who-it's-for |
| `/read-book <input> quotes` | quotes | Pull-quote highlights only, with chapter context and page refs |
| `/read-book <input> study` | study | Notes mode + 10–20 spaced-repetition Q&A cards |

If the book is long (>200 pages) and mode is unspecified, default to `notes` but warn it'll take many tool calls.

## Step 3 — Get the text + chunk

See `references/sources.md` for per-source ingestion. Output of this step: text content + a chunking plan.

**Chunking strategy** (hybrid, in priority order):

1. **By chapter** if a TOC exists (PDF with bookmarks, EPUB/MOBI converted via pandoc preserves chapter headers)
   - Use `pdfinfo <pdf> | grep "Pages"` for PDFs
   - Use `pdftotext -layout <pdf> | grep -i "^chapter\|^part"` for chapter detection, or read TOC from page 1–5
   - EPUB: after `pandoc <epub> -o tmp.md`, chunks are between `# Chapter X` headers

2. **By page count** for PDFs without TOC: 50 pages per chunk

3. **By character count** for text/markdown: 30,000 chars per chunk (~7,500 words)

Save the chunking plan as `~/Documents/books/<author>-<title-slug>-<YYYY-MM-DD>/chunks.json`:

```json
{
  "source": "<path>",
  "title": "<book title>",
  "author": "<author>",
  "type": "pdf",
  "total_pages": 287,
  "chunking": "by-chapter",
  "chunks": [
    {"i": 0, "label": "Introduction", "pages": "1-12"},
    {"i": 1, "label": "Chapter 1: The Problem", "pages": "13-32"},
    ...
  ]
}
```

## Step 4 — Read each chunk

Loop:
1. Read chunk N (`Read` tool with `pages:` for PDF, full file for text/MD)
2. Extract per the chosen mode (see `references/output-modes.md` for templates)
3. Append the chunk's notes to `~/Documents/books/<workdir>/notes-<NNN>-<label-slug>.md`

For PDFs, **don't read the whole book in one call** — Claude's PDF tool maxes around 10 pages. Process chunks individually.

If a chunk fails to extract anything useful (e.g., it's mostly diagrams or front-matter), log the skip and continue.

## Step 5 — Aggregate into final notes file

Combine all chunk notes into a single `~/Documents/books/<workdir>/notes.md` matching the mode's full-book template (see `references/output-modes.md`).

Top of the file always has the metadata block + the second-brain-compatible frontmatter:

```markdown
source: <file path or URL>
captured: YYYY-MM-DD
type: book
book_title: <title>
author: <author>
mode: notes
chunks: <count>
chunking: <strategy>

# <title> by <author>

## TL;DR
<2–3 sentences>

## Key takeaways
1. ...

## Chapter notes
...

## Cross-references (suggested for wiki)
- Could connect to [[Longevity Biomarkers]] (per Chapter 3 discussion of biomarkers)
- Could connect to [[Productivity & Systems]] (per Chapter 7 framework)
```

The cross-reference suggestions are advisory — they're suggestions for `/sb compile` to act on, not auto-applied. Keep responsibilities separated.

## Step 6 — Offer to capture to second-brain

Ask:

> *"Want to capture this to second-brain? I'll write it to `${SECOND_BRAIN_VAULT:-$HOME/Documents/SecondBrain}/raw/highlights-<slug>.md` matching your vault's `highlights-` type prefix."*

Default is **ask**, never auto-write. If yes:
1. Copy the final `notes.md` (with the second-brain-compatible frontmatter at top) to `${SECOND_BRAIN_VAULT:-$HOME/Documents/SecondBrain}/raw/highlights-<slug>.md`
2. Tell the user the path
3. Suggest: *"Run `/sb compile` later to merge this into wiki pages — the cross-reference suggestions in the footer are starting points."*

If the user skips capture, the workdir still has everything — they can grab the file later.

## Step 7 — Report

In chat:
- One-line headline: `<title> · <author> · <total_pages or word count> · <mode> · <chunks processed>`
- Workdir path
- The TL;DR section
- For `notes` / `study` modes: brief list of top 3 takeaways
- For `quotes` mode: top 3 quotes
- If captured to second-brain: that path too

## Modes (quick invocations)

| Invocation | Mode | Behavior |
|---|---|---|
| `/read-book <input>` | notes | Full pipeline, default mode |
| `/read-book <input> summary` | summary | Just TL;DR + key takeaways (1 read pass for short books, sampled chapters for long) |
| `/read-book <input> quotes` | quotes | Chapter-by-chapter, but only output quotes |
| `/read-book <input> study` | study | Notes + Q&A spaced-rep cards |
| `/read-book <input> --capture` | (any) | Skip the ask step, auto-write to second-brain raw/ |
| `/read-book <input> --render pdf` | (any) | Also render the final `notes.md` to PDF via pandoc (uses `~/.local/share/makerskills/render.css`). See `references/output-modes.md`. |
| `/read-book <input> --render html` | (any) | Same as above but HTML |

## Output

- **Deliverable.** Follows `references/book-notes-template.md`: the metadata block, TL;DR, key takeaways, chapter notes in the chosen mode's shape (`output-modes.md`), and the suggested cross-references. Match the specificity of `references/example-the-patient-engineer.md`, not its book, chapters or lengths.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Book notes: <title> by <author> (<mode>)", skill_used: "artemis:read-book", tags: ["artemis", "read-book", "<author slug>"])`. A rerun in the same mode on the same day is `update_artifact`. On the person's yes, the same notes also go to the vault's `raw/highlights-<slug>.md` per Step 6. A book's claims about the market are not context: when one bears on positioning or an audience, name it in the report and leave any context proposal to `artemis:research-ingest` with the citation.
- **Score.** Against the `book-notes` rubric, routed by conventions section 6. A paraphrase presented as a verbatim quote is an automatic low.
- **Ends with.** No decision.

## Error handling

| Failure | Response |
|---|---|
| EPUB/MOBI without pandoc / ebook-convert | Tell the user: `brew install pandoc` or `brew install calibre` (calibre includes `ebook-convert`) |
| PDF is scanned (no text layer) | Suggest OCR first: `brew install ocrmypdf && ocrmypdf <pdf> <pdf-ocr.pdf>` |
| PDF has no detectable TOC | Fall back to 50-page chunks. Note in the metadata. |
| Book is unusually long (>500 pages) | Warn cost / time, ask if the user wants summary mode instead of full notes |
| Chunk extraction empty | Skip the chunk, log, continue. Don't fail the whole run. |

## Notes on quality

- **Don't summarize beyond recognition.** A 30-page chapter should produce 8–15 lines of notes, not 3. Compression is good; flattening is bad.
- **Preserve specifics.** Names, numbers, dates, quotes — keep them. The whole point is later-the user can grep "what did Andy Wilkinson say about X" and find it.
- **Quotes are sacred.** When you flag a quote, copy it verbatim. Note the page if possible.
- **Action items are explicit.** If the book makes you think "I should do X," flag it explicitly. These are the highest-leverage outputs.
- **Frameworks deserve their own bullets.** When the author names a framework (e.g., "the 9-dimension filter," "Save the Cat beats"), call it out by name in the notes.

## Related

- `artemis:second-brain`: the main integration; `highlights-<slug>.md` goes to `raw/`, then `/sb compile` merges it into wiki pages.
- `artemis:deep-research`: when a research question turns up a book, read-book is the next step; the notes feed the brief.
- `artemis:business-brainstorm`: books on similar business models as evidence when scoring an idea.
- `artemis:decide`: when a decision hinges on what an author has written.
- `artemis:talk-and-workshop`: book takeaways become talk material.
- `artemis:watch-video`: the sibling skill for recordings; for an audiobook, use its transcript mode.
