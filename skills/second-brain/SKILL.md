---
name: second-brain
description: "When the person wants to capture into, compile, query, lint, connect or search their own markdown Second Brain vault (the Karpathy LLM Wiki pattern: raw/ sources, wiki/ compiled topic pages, outputs/ generated answers), in Obsidian or any markdown folder. Also use when they say '/second-brain', '/sb', 'capture this', 'save this to my brain', 'compile the wiki', 'process raw notes', 'query my wiki', 'ask my brain', 'lint the wiki', 'find connections', 'search my notes', or the casual 'what did i save about pricing again'. For the team's marketing truth (positioning, audiences, research), use Quiver context and artemis:research-ingest, never the vault. For research outside the vault, see deep-research."
metadata:
  version: "0.2.0"
  artemis-inputs: "mode (capture, compile, query, lint, connect, search), source or question, vault path (optional)"
  artemis-reads: "none"
  artemis-pulls: "artifacts"
  artemis-writes: "artifact, context-proposal"
  artemis-adapters: "repo (optional)"
  artemis-output-type: "brain-query"
  artemis-public: "false"
  artemis-decision: "none"
  artemis-source: "coreyhaines31/makerskills skills/second-brain @1868b81"
  artemis-license: "MIT"
---

# Second brain

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/second-brain`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published.

Load `artemis:conventions` first.

Wraps an existing Second Brain in Obsidian (or any markdown-based vault). The wiki vault's CLAUDE.md is the authoritative schema — the skill orchestrates the operations the user has been doing manually.

## Intake

The vault is the person's own notes, not the workspace's marketing truth. This skill works on the vault as published and uses Quiver for two things: query answers worth sharing are saved as artifacts, and a product, market or audience fact found in the vault becomes a context proposal, never a vault page in place of one.

Needs a file system: Claude Code or Cowork. In Claude's web or desktop app without file access, say so in one line and stop; with a git-backed vault, `capture` and `search` can run through the repo adapter as described under "Multi-writer git sync".

1. **Connection.** `get_context`, reading no fields. Stop on the conventions errors.
2. **Vault.** Step 1 below: the path from `references/vault-config.md` or `$SECOND_BRAIN_VAULT`, and the vault's own `CLAUDE.md` as the schema.
3. **Lists.** For `query`, `list_artifacts` for earlier answers (type `other`, tagged `second-brain`) so a repeated question links the earlier answer.
4. **Memory.** `recall(query: "second brain vault", scope: "me")` when the memory tools exist, for the vault path and working preferences.
5. **Rubric.** For `query`, look up the workspace rubric for `brain-query` (conventions, section 5). When there is none, offer the shipped one in `references/brain-query-rubric.md`.
6. **Questions.** Only the mode and the source or question when the invocation doesn't give them, and the capture type when the content is ambiguous.

The vault writes the method describes (raw/, wiki/, wiki/INDEX.md, outputs/) stay in the vault. The folders the method marks off-limits stay off-limits.

## Mental model

Three layers, each with a clear role:

```
raw/      →  wiki/         →  outputs/
sources      compiled         generated
                              artifacts
```

- **raw/** — unprocessed source material. Articles, highlights, ideas, braindumps, tweets. Type-prefixed (`article-`, `idea-`, `highlights-`, `braindump-`, `note-`, `resource-`, `tweet-`). Never deleted — source of truth.
- **wiki/** — AI-compiled topic pages. One page per concept, not per source. Interlinked via `[[wikilinks]]`. `INDEX.md` at root.
- **outputs/** — generated artifacts from queries: research summaries, analyses, slide decks. Named descriptively.

Folders to leave alone during wiki ops: `Projects/`, `Daily/`, `Templates/`, `Inbox/`, `Notes/`, `Tasks.md`, `Kanban.md`, `Home.md`.

## Step 1 — Load vault config + schema

1. Read `references/vault-config.md` for the vault path (default: `${SECOND_BRAIN_VAULT:-$HOME/Documents/SecondBrain}/`)
2. Read `<vault>/CLAUDE.md` for the authoritative schema. If present, trust it over `references/schema.md` — the user's vault is the source of truth.
3. If no `<vault>/CLAUDE.md`, fall back to `references/schema.md`.

## Step 2 — Parse mode

| Invocation | Mode |
|---|---|
| `/sb capture` / `/second-brain capture` / "capture this" / "save this to my brain" | **capture** |
| `/sb compile` / "compile the wiki" / "process raw notes" | **compile** |
| `/sb query <question>` / "ask my brain X" / "what does my brain say about Y" | **query** |
| `/sb lint` / "lint the wiki" / "health check my brain" | **lint** |
| `/sb connect` / "find connections" / "suggest wikilinks" | **connect** |
| `/sb search <term>` / "search my notes for X" | **search** |

## Step 3 — Run the mode

### capture

Inputs: URL, pasted text, file path, or screenshot.

1. **Detect type** from content:
   - URL → `article-`
   - Pasted text with quoted highlights → `highlights-`
   - User's own thoughts / brainstorm → `braindump-` or `idea-`
   - Single tweet / X post → `tweet-`
   - PDF, video, podcast → `resource-`
   - Quick reference (recipe, command, fact) → `note-`
   - If ambiguous, ask.
2. **Generate a descriptive filename**: `<type>-<kebab-case-topic>.md` (e.g., `article-andrew-wilkinson-tiny-manual.md`). Use the source title or topic — not the URL slug.
3. **Add metadata to the top:**
   ```markdown
   source: <URL if applicable>
   captured: YYYY-MM-DD
   ```
4. **Save to `<vault>/raw/`**.
5. If the source is a URL, fetch the article content (via WebFetch or agent-browser for auth-walled) and save the readable text — not just the URL.
6. **Report** path + a one-line summary of what was saved.

Don't compile into the wiki here — capture is fast intake. Compilation is a separate, deliberate pass.

### compile

The expensive but valuable operation. Process unprocessed raw files into wiki pages.

1. **Find unprocessed raw files**: grep `wiki/*.md` for `Sources` sections; the raw files NOT listed are unprocessed.
2. **Read each unprocessed raw file** + the existing `wiki/INDEX.md`.
3. **For each raw file**:
   - Extract key concepts, facts, insights
   - **Default: merge into an existing wiki page** if the topic overlaps. Only create a new page if the concept doesn't fit anywhere.
   - **One page per concept, not per source.**
   - Use `[[wikilinks]]` for every related concept
   - Add the raw file under the wiki page's `## Sources` section with a one-line note on what was drawn from it
4. **Update `wiki/INDEX.md`**:
   - Add new pages under their category (Creative / Health & Longevity / Faith & Personal Growth / Business / Personal Growth / Tech / Hobbies / Sci-Fi / Pets — or new category if needed)
   - One line per entry: `- [[Page Name]] — brief description`
5. **Connections section is mandatory** on every wiki page. If a new page has no connections, find one before saving.
6. **Quality > quantity.** If a page would be <100 words, hold the raw file for now and ask the user if it should be merged into an adjacent page.

Output: list of pages created/updated, what merged where, anything held for clarification.

### query

Answer a question using ONLY the wiki/raw corpus. Different from `deep-research` (which goes external).

1. **Read `wiki/INDEX.md`** to identify potentially relevant pages
2. **Read those pages** + traverse `[[wikilinks]]` 1–2 hops
3. **Compose the answer**:
   - Cite wiki pages by name: *"Per [[Microplastics Detox]]..."*
   - If the wiki contradicts itself, surface both sides
   - If the wiki doesn't contain the answer, say so and offer to run `/deep-research` to expand
4. **Save to `outputs/<YYYY-MM-DD>-<question-slug>.md`** with:
   - The original question
   - The answer
   - List of wiki pages consulted
5. **Show the answer in chat** + path to the saved output
6. **Optional render**: if `--render pdf` or `--render html` was passed, pipe the output through pandoc using the shared stylesheet. See `references/schema.md` → "Publishing alternatives" for the commands.

### lint

Health check the wiki.

Check:
1. **Orphan pages** — wiki/*.md that aren't in INDEX.md
2. **Connection orphans** — pages with no `[[wikilinks]]` to other pages
3. **Unprocessed raw** — raw files not listed under any wiki page's Sources
4. **Stale pages** — most recent source >6 months old AND topic is volatile (AI, marketing, finance, health protocols)
5. **Topic gaps** — concepts mentioned in 3+ pages without their own dedicated page
6. **Contradictions** — wiki pages making opposing claims without flagging it
7. **Missing connections** — pages on clearly related topics with no `[[wikilink]]` between them (suggest `/sb connect`)

Output: prioritized list. Most important first (broken structure beats stale content).

### connect

Find pages that should be linked but aren't.

1. Build a topic map from INDEX.md + page summaries
2. For each page, find 2–5 other pages with thematic overlap
3. Check whether each candidate is already linked
4. Suggest the missing links — and if the user approves, edit the pages to add them to their `## Connections` sections

### search

Quick grep across `wiki/` + `raw/` for a term. Return matching files with a 2-line excerpt around the match. Faster than `query` when the user knows what page they're looking for.

## Multi-writer git sync (remote agents)

When the vault is git-backed to a hosted remote (GitHub/GitLab), the remote becomes a **capture API for agents that don't have filesystem access** — cloud agents, scheduled jobs, other machines. Any agent that can reach the git host's API (directly, or through an MCP integration layer like [Executor](https://executor.sh)) can read the wiki and capture into `raw/` by committing to the default branch.

The discipline that keeps writers from diverging:

1. **Local sessions pull before writing**: `git pull --rebase --autostash` at the start of any vault work, push after committing. Never assume local is current — a remote agent may have committed since the last session.
2. **Obsidian users**: install the community **Git** plugin with auto-pull on an interval (~10 min) and pull-on-startup, but leave its auto-commit/auto-push **off** — sessions and agents own commits, which keeps history semantic instead of a stream of "vault backup" noise.
3. **Remote agents commit append-mostly**: new files in `raw/` with descriptive commit messages. Append-mostly writes to distinct files make conflicts rare, and rebase absorbs interleaved writers cleanly.

Verify the loop once end-to-end when setting it up: remote commit via API → local pull → file appears in the vault.

## Sibling implementations (reference)

Two other systems following the same raw → wiki → outputs pattern. Both are worth watching as upgrade paths.

- **[Hermes' `llm-wiki` skill](https://hermes.team)** — off-the-shelf implementation of the 3-folder pattern. Pre-built workflows for compile / query / lint. Useful for comparing schema decisions.
- **[Gbrain](https://github.com/garrytan/gbrain)** by Garry Tan — much more sophisticated. Treats the brain as a database (Postgres or PGLite) with synthesis, graph traversal, gap analysis, scheduled cron maintenance, and MCP integration. Powers a 146K-page deployment with 24K people entities. If the user's vault outgrows the markdown-only pattern, Gbrain is the upgrade direction. Borrows worth adopting today even without migrating: **people-as-entities** (the `person-` raw type + `People` wiki page) and **scheduled maintenance** (wire `compile` and `lint` to fire on a recurring schedule via the `loop` or `compound-engineering:schedule` skill).

## Output

- **Deliverable.** `query` follows `references/brain-query-template.md`: the question, the answer citing wiki pages by name, contradictions, gaps, and the pages consulted. The other modes print their report in the session (paths written, pages created or updated, lint findings by priority). Match the specificity of `references/example-rosa-mendes.md`, not its topics or pages.
- **Becomes.** `query` writes `outputs/<YYYY-MM-DD>-<question-slug>.md` in the vault as published and, when the person wants it shared with the workspace, one artifact: `save_artifact(type: "other", title: "Brain query: <question> <YYYY-MM-DD>", skill_used: "artemis:second-brain", tags: ["artemis", "second-brain"])`. When a vault page holds a fact about the product, the market or an audience that differs from Quiver context, raise `propose_context_update` with the vault page as the rationale's source; never copy context into the vault or the vault into context.
- **Score.** `query` against the `brain-query` rubric, routed by conventions section 6. An answer that cites no wiki page, or fills a gap from outside the vault without saying so, is an automatic low. Other modes are not scored.
- **Ends with.** No decision.

## Notes on quality

- **Quality over quantity.** Fewer well-connected wiki pages beat many thin ones. Hold raw files for clarification if compilation would produce a thin page.
- **Don't flatten nuance.** If two raw sources contradict, the wiki page should note the disagreement, not pick a side silently.
- **Connections section is mandatory** — every wiki page must link to at least one other page.
- **Never delete raw files** after compilation. They're the source of truth.
- **Never modify** files in `Projects/`, `Daily/`, `Templates/`, `Notes/`, `Tasks.md`, `Kanban.md`, `Home.md`, or `Inbox/` during second-brain operations. Those belong to other workflows.

## Related

- `artemis:deep-research`: when `query` finds gaps, expand from outside sources; its brief can be captured back into `raw/`.
- `artemis:paste`: capture terminal or CLI content cleanly into `raw/`.
- `artemis:read-book` and `artemis:watch-video`: produce `highlights-`, `call-`, `note-` and `resource-` files for `raw/`.
- `artemis:decide`: pulls principles from the vault's philosophy pages.
- `artemis:pm`: owns project boards; the vault's `Projects/` folder stays off-limits here.
- `artemis:research-ingest`: for customer and market evidence, which belongs in Quiver research, not the vault.
