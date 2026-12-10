# Use case harvest template

The skeleton every run of this skill fills. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**. Tables can run long; the word ranges count prose only.

## Title block

- **Purpose:** tells a reader the category, the competitors covered and the date in one glance.
- **Length:** 20 to 40 words.
- **Structure:** `# Use case harvest: <category>`, then one line: audience, competitors covered, period, date, Quiver artifact link.
- **Voice notes:** the job in one sentence; no adjectives.

## 1. Scope and coverage

- **Purpose:** a reader knows what the catalog can and can't tell them, and can repeat the run.
- **Length:** 80 to 200 words.
- **Structure:** the job sentence and the boundary, the total row count with the count per source, then a table:

  | Source | Used or skipped | Reason when skipped | Items found | Kept | Dropped |
  |---|---|---|---|---|---|

  One row for each of the ten sources in `references/method.md`, always.
- **Voice notes:** a skipped source names exactly what would unlock it and what it would add.

## 2. Patterns

- **Purpose:** product, sales and marketing owners see the shape of the market in one table.
- **Length:** 60 to 200 words.
- **Structure:** a table, largest pattern first, then one line on the type split:

  | # | Pattern | Count | Stacks most used | Which of our products could do the job |
  |---|---|---|---|---|

- **Voice notes:** a pattern is a job in a setting. "Cannot" names the reason. Counts add up to the total.

## 3. Catalog

- **Purpose:** anyone can check a pattern against its rows and open each source.
- **Length:** 0 to 150 words of prose; the tables carry the content.
- **Structure:** one subsection per pattern, `### P<n>. <pattern> (<count>)`, each with a table of the fixed columns in `references/method.md`:

  | # | Key | Use case | Job | Buyer | Industry | Workflow | Pain | Who pays | Stack | Type | Serves | <flag columns> | Source |
  |---|---|---|---|---|---|---|---|---|---|---|---|---|---|

- **Voice notes:** flags are `unknown`, or `Y` or `N` followed by the source's words that set them (`Y ("retries when the merchant is down")`). People by role, never by name. Keys carry over unchanged from the earlier harvest.

## 4. Who pays

- **Purpose:** the person sizing the market sees who pays for products in the category, from sources only.
- **Length:** 40 to 150 words.
- **Structure:** three tables:

  | Company | Vendor | Use case | Source |
  |---|---|---|---|

  | Figure (as quoted) | Who | Source |
  |---|---|---|

  | Vendor | Plans | Usage price | Limits | Source | Date read |
  |---|---|---|---|---|---|

- **Voice notes:** figures as the source states them. No estimates. An empty table says "No public figure found in the sources read."

## 5. Scale by stack

- **Purpose:** a reader sees which SDKs teams install, as context for the patterns.
- **Length:** 20 to 80 words.
- **Structure:** a table:

  | Package | Ecosystem | Monthly downloads | Dependents | Date read |
  |---|---|---|---|---|

- **Voice notes:** leave the section out when npm and PyPI were skipped, and say so in Coverage.

## 6. Signals

- **Purpose:** the team sees what the catalog says about its hypotheses and the questions it asked to weight.
- **Length:** 100 to 400 words.
- **Structure:** one bold lead line per signal, then the rows that bear on it with counts and names, then a table:

  | Hypothesis | Supported, contradicted or silent | Rows |
  |---|---|---|

- **Voice notes:** state what the rows show. A signal with no rows says "No source in this harvest names <x>."

## 7. What changed

- **Purpose:** on a rerun, the reader sees only what is new since the earlier harvest.
- **Length:** 40 to 200 words.
- **Structure:** the earlier harvest's link and date, then exactly four labelled lists, in this order, each `none` when empty: **New rows** (by pattern, with keys), **New sources on known rows** (by key), **Price changes** (vendor, field, old, new, source, date read), **Newly available sources**. The final message's change summary uses the same four lists. Items matched to a known row with doubt are listed under new sources, with a note. Only those four kinds go here: unchanged matches, carried keys and dropped items are counts in Coverage; competitor news and scope notes go in Signals or Open decisions. A correction to the earlier harvest (a miscount, a flag its source doesn't support) is one line in Coverage. Nothing else is a line in What changed, in the artifact or the final message.
- **Voice notes:** leave the section out on a first run.

## 8. Queries

- **Purpose:** the next run repeats this one exactly.
- **Length:** 0 to 60 words of prose.
- **Structure:** for each source that was used, its name in bold, then its own fenced block (never one block for all sources), with every query, URL and collection call as run: search strings, fetched URLs, and the Quiver or adapter calls that supplied rows (`list_research_entries(limit: 200)`, `crm.find(kind: "company", name: "Freightline")`). Intake reads that supplied no rows (`get_rubric`, `recall`, `get_integrations`, `last_seen`) are left out.
- **Voice notes:** exact strings and arguments, no paraphrase, no result notes beside them.

## Open decisions

- **Purpose:** what a person has to choose before this deliverable is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer.
- **Voice notes:** leave the section out when nothing is open. Never pad it.
