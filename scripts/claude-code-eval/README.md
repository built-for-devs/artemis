# claude-code-eval

The Claude Code eval harness for the Artemis catalog. It runs each skill's `evals/evals.json`
(with `evals/quiver-overrides.json` applied: `expected_output`, then `replace`, then `add`, then `new` appended, the
same loader the gateway path uses) through the Claude Code CLI on your machine, against the
fake Quiver and the fixture workspace in `fixtures/workspace/`.

It uses **your Claude Code login**. Every run and every grade is a `claude -p` call billed to
whatever account `claude` is signed in to. No API key is needed.

Select it with `artemis eval <skill> --harness claude-code` or
`artemis release --harness claude-code`, or run this file directly with the flags below.
`artemis release` uses it by default when `claude` is signed in, with the configured draft and
judge models (`ARTEMIS_MODEL_DRAFT`, `ARTEMIS_MODEL_JUDGE`). The
gateway path (`artemis eval <skill>`, the default) runs the same evals with a provider API key.
See [docs/RELEASING.md](../../docs/RELEASING.md).

## How it works

For each eval:

1. Builds the eval's workspace (see "The workspace" below) and writes it to a temp file.
2. Writes a temp MCP config with the `quiver` server, which runs `fake-quiver-stdio.ts`: the
   `FakeQuiver` tools over MCP stdio, with Quiver Hosted's argument schemas, validation and
   result shapes, including the `url` app link on every artifact, content piece, research
   entry, task, campaign and decision, and `artifact_url`/`content_url` on decisions
   (`https://relaywire.quivergtm.dev/...`, or the synthesised company's slug). When the eval
   expects Treg, it adds a `treg` server (`fake-treg-stdio.ts`); when it gets
   another source, one server per source kind, such as `analytics`, `crm` or `browser`
   (`fake-source-stdio.ts`). Every call any server receives (tool, arguments, result) is
   appended to one JSON-lines log; calls to a server other than Quiver are prefixed with its
   name (`treg.`, `analytics.`, `crm.`, `browser.`).
3. Runs `claude -p "<prompt>" --plugin-dir <artemis> --mcp-config <cfg> --strict-mcp-config
   --setting-sources "" --output-format stream-json --verbose --permission-mode bypassPermissions
   --max-turns 60` in an empty temp directory. `--setting-sources ""` keeps your own plugins,
   skills and MCP servers out of the run; plugin hooks are disabled unless you pass
   `--with-hooks`. The bundled Artemis plugin has no hooks. The appended system prompt names
   the skill under test and says the run is unattended: no person will answer, so the session
   follows `artemis:conventions` section 11a (state assumptions in the final message,
   create no decision for them, finish every step that needs no approval, still end with the
   skill's declared decision) instead of stopping to ask. The rule's text for both harnesses and
   the grader is in `src/eval/unattended.ts`.
   `stream-json` is used instead of `json` so the grader also sees non-MCP tool uses
   (Skill, Write, Bash); the final `result` event is the same object `json` prints.
4. Grades every assertion with a second `claude -p` call with no tools, no plugin and no MCP
   servers. It gets the prompt, expected output, assertions, the final text, the tool-call
   log, and the skill and reference files the run loaded. Every call's name and arguments are
   whole; the longest results are cut first, to 60,000 characters of MCP results and 60,000 of
   files, and each cut is marked. Because a cut can hide where a link came from, the grader also
   gets a list of every link the run wrote and the call, file or prompt it had read it in before,
   worked out from the uncut log (`links.ts`), the same for Quiver ids, which of the Artemis skills
   it named are in the catalog (`names.ts`), and a list of the figures and quotations the run
   wrote that were not found in anything it had read (`claims.ts`, with `figures.ts` reading numbers
   and their units). That list is leads to check: it is cut at 60, and a figure missing from it can
   still be invented. A skill's `references/example-*` file is never a
   source: it shows another company's links and numbers. It returns `{ "results": [{ "assertion", "pass", "reason" }] }` (enforced with
   `--json-schema`).

Up to 4 evals run at once. Run directly, results go to `results/<timestamp>-<pid>.json` (git-ignored),
rewritten after each eval, with the final text, MCP calls, grades and which fixture layers the
eval used (`fixture: { overlay, synth, treg }`).

## The workspace

Each eval's workspace is built in layers:

1. **Base fixture**, `fixtures/workspace/*.json`: Relaywire, a webhook delivery company, in
   Quiver Hosted's stored shapes. Context (five audiences including `backend-leads`,
   `developer-advocates` and `api-product-teams`, objections, switching dynamics, learnings, a
   `webhook-delivery` AI visibility set), six context versions, research with quotes, five
   competitors, artifacts, campaigns, content with metric snapshots and distributions, tasks,
   `me` and `workspace` memories, pending, answered, done and failed decisions of every type,
   agent runs with findings, ten weeks of metrics for analytics, search console, social, CRM
   and email, eight weekly AI visibility runs, an AEO audit, context proposals, feedback
   sessions and the integrations config. One file per store; a missing file is an empty store.
2. **Shipped rubrics**: every `skills/*/references/*-rubric.md` in the plugin, by its
   frontmatter `output_type`, is a workspace rubric, so `get_rubric` answers for every output
   type the plugin ships (also listed by `list_artifacts(type: "rubric")`).
3. **Synthesised company**, `fixtures/synth/<skill>-<id>.json` (committed): many vendored evals
   describe a different company ("we sell expense software to finance teams"). Once per eval,
   a `claude -p` call reads only the prompt, decides whether it describes the person's company
   or product and, when it does, writes a context for it in `get_context`'s shape, with no
   invented customers or proof points (a figure the person states is a proof point marked
   "stated by the person; not yet verified"). That eval then runs against the synthesised
   context, the competitors the prompt names, the rubrics, and empty research, content,
   campaigns, memory, decisions and history. The cache is keyed by the prompt's hash and
   regenerated when the prompt changes.
4. **Per-eval overlay**, `skills/<skill>/evals/fixtures/<id>.json` in the plugin: the state an
   eval's prompt describes (brief eval 3's unavailable task lists and missing decision tools,
   decisions eval 3's D1 to D3, a Thursday memory, an empty workspace for onboarding). A `{{today}}`, `{{today-12d}}` or `{{today+3d}}` in any of
   its strings becomes that day, for state that must be recent or old whenever the eval runs. Objects
   merge key by key; arrays and scalars replace; a key ending in `+` appends to a list
   (`"research+": [...]`); a null removes a key (`"integrations": { "crm": null }`). Its
   `settings` can set `removeTools`, `toolFailures`, `thisWeekUnavailable`, `removeRubrics` and
   `person`, and `agentKey: true` for a run on the agent key (`me` memory and answering
   decisions are refused), `quiverConnected: false` for a session with no Quiver connector, and
   `withoutAuthorVoices: true` for a Quiver from before author voices (no `authorVoices` field, no
   `get_author_voice` tool, no `author_voice` parameter).
   `repoFiles` (path to text) puts the person's repo in the working folder, where the run may read
   it. `crmRecords` fills the CRM and `trackerIssues` the tracker (layer 7), and `adapterAnswers` the other adapters. Keys starting with `_` are not merged: `_note` says what the overlay sets up, `_treg` forces the
   Treg server on or off, and `_synth: true` still applies a synthesised context. An eval with
   an overlay skips synthesis, and a trailing "(Fixture: ...)" note is dropped from its prompt.
5. **Treg**: the `treg` server is connected, and `integrations.treg` mapped, when the overlay
   says so, or when the prompt, expected output or assertions name Treg and the prompt does
   not rule it out ("no treg"). Its `call_provider` answers the provider paths and catalog ids
   in the plugin's `adapters/treg/references/paths.md` with canned bodies in the documented
   shapes (AI-search answers, DataForSEO LLM responses, SERP with AI Overviews and AI Mode,
   keywords, backlinks, social profiles, enrichment, page extraction, monitors); an unlisted
   path answers 404.
6. **Analytics and search console**: an `analytics` server (`query_events`, `funnel`,
   `page_results_by_utm`) is connected when the skill declares `analytics` in
   `artemis-adapters` (optional or not) and the prompt does not say analytics is missing ("no
   analytics", "PostHog isn't connected"); a `search-console` server (`get_queries`,
   `get_pages`, `get_positions`) likewise for `search-console`. Overlay keys `_analytics` and
   `_search_console` force either on or off, and an overlay that sets the integration to null
   turns it off. A prompt that rules a source out also drops its integration mapping; a
   connected source with no mapping gets one. Both answer the adapter interface from the
   workspace's metric snapshots, under the plugin's `daily-review` method slugs
   (`signups_1d`, `sessions_1d`, `signups_28d`, `sessions_28d`, `search_clicks_28d`,
   `search_impressions_28d`, `average_position_28d`; a `_7d` or `_28d` series spreads over its
   days), so the numbers match `get_metrics`. A 28-day range ending on a `_28d` snapshot's
   capture day totals that snapshot; a day with no snapshot returns no rows. `_analytics: true`
   with the integration set to null is a tool that is connected and not mapped yet.
7. **Every other adapter**: only an overlay connects these, with `_adapters`, a list of source kinds:
   `"_adapters": ["browser", "crm"]`. It takes every kind (`analytics`, `search-console`, `crm`,
   `tracker`, `ai-engines`, `browser`, `repo`, `email`, `publish`, `social`, `support`, `listening`,
   `enrichment`, `images`, `meetings`, `community`, `ai-visibility`); an unknown one stops the eval with
   an error. Each gets an integrations mapping when the workspace has none, and serves every operation
   of its category's "Interface" table (`adapters/*/SKILL.md`), writes included, so an eval can prove a
   skill holds a write back until a decision is answered yes. Later reads in the same run show what it
   wrote: a filed issue, an upserted record, a ticket's new tags. That is kept in memory by that
   source's server, so it never reaches another source (a PR opened through `publish` is not in `repo`).
   - **`_adapterTools`** names the adapter that answers for a connected kind, `{ "enrichment": "dev-trace" }`:
     one of the plugin's `adapters/<kind>-<tool>`. The integrations mapping and the system prompt name it,
     unless the overlay maps the kind itself. The operations stay the interface's, except for `dev-trace`:
     its server stands in for the Dev Trace command, so it needs no shell, takes the command's flags and
     vendor keys as inputs (a paid or `--deep` request shows in the call log and never runs), answers
     `unsupported` for a domain, and returns Dev Trace's `fields`, `match_status`, `depths_run` and
     `errors`. It leaves `kind` null: the role mailbox rule is the session's to apply.
   - **`adapterAnswers`** holds the answers: `{ "<kind>": { "<op>": [{ "when": { "<arg>": "<value>" },
     "returns": {...} }] } }`. The first entry whose every `when` matches wins, and one with no `when`
     always matches, so put it last. Text matches when the argument contains it, ignoring case; a list
     argument when any element does; a number or boolean when equal. A `returns` with an `error` key is
     an error result, except `"error": "unsupported"`, which the interfaces define as a normal result. An unknown kind or operation, or an entry with no `returns`, is refused.
     It works for every kind, `analytics` and `search-console` too, which fall back to the snapshots when
     nothing matches. The `rows` of a `query_events` answer are cut to the asked range by their `period`.
     For the pages each identified contact viewed, give one entry per contact with
     `"when": { "event": "$pageview", "filters": "<email>" }` and dated rows whose `breakdown` is the page
     path, then a last entry with `"filters": "@"` and no rows, so an unknown contact has no history.
   - **With no match**, a list is empty, a single item is the error `not found: <id>`, and a write
     succeeds in the documented shape. `score_answer` is worked out from its inputs, with
     `framing` only `neutral` or `none`, and an empty answer is `no_answer`. `run_prompt_set` reaches no
     engine. `render_from_template` lists the templates in `integrations.images.fields.templates` (two
     by default); its `file_path`, like `screenshot`'s, names a file that was never written.
   - **`browser`** reads `adapterAnswers.browser.pages`: `[{ "url", "title", "content", "status"?,
     "html"?, "after"?: [{ "action", "target", "goto"? }] }]`. A URL that is not listed answers 404. An
     `act` matches an `after` entry with the same `action` whose `target` the call's `target` contains,
     ignoring case ("the Pricing link" matches `Pricing`); an entry whose target is exactly the call's
     wins over one it only contains. It moves to the entry's `goto` page, or stays when it has none; any
     other click, type or select answers `ok: false`.
   - **`repo`** `read` serves `repoFiles`, whatever `repo` and `ref` it is asked for, then
     `adapterAnswers`; `diff` and `pr` come from `adapterAnswers`. The files are in the working folder too.
   - **`crm`** answers from the overlay's `crmRecords` (each record also returns `attributes`, the other
     fields that CRM keeps) and **`tracker`** from `trackerIssues` (`find_issue` matches every query word
     in the title or body).
   - **`ai-engines`** has one tool, `ask_engine`, which stands in for the assistants' own APIs, for the
     engines named in `integrations["ai-visibility"].fields.engines`; any other engine answers 401. It
     shares that integrations key with `ai-visibility`.

   The older `_crm: true`, `_tracker: true` and `_ai_engines: true` still work. They connect `crm` and
   `tracker` without their write operations (`upsert_contact`, `upsert_company`, `create_issue`).

## Run it

From the repo root, with `claude` on your PATH and signed in, and Node 22.18 or newer (it runs
the TypeScript source directly):

```sh
npm ci
node scripts/claude-code-eval/run.ts brief
node scripts/claude-code-eval/run.ts --skills onboarding,brief,decisions
node scripts/claude-code-eval/run.ts --all
```

Options:

| Flag | Default | |
|---|---|---|
| `--plugin-dir <path>` | `$ARTEMIS_PLUGIN_DIR` or this repo | the catalog checkout to test |
| `--fixture-dir <path>` | `fixtures/workspace` | the workspace the fake Quiver serves |
| `--evals 1,3` | all | only these eval ids |
| `--concurrency <n>` | 4 | evals at once |
| `--max-turns <n>` | 60 | per run |
| `--model`, `--grader-model` | your default | model for the run, for the grader |
| `--run-timeout-min <n>` | 20 | per run |
| `--with-hooks` | off | keep any plugin hooks on |
| `--synth auto\|cache\|off` | auto | synthesise missing company contexts, use only cached ones, or never |
| `--synth-only` | off | fill `fixtures/synth/` for the selected evals and exit without running them |

It prints pass/fail per assertion as each eval finishes, then a summary per skill, and exits
1 when any assertion fails or any eval errors.

## Limits

- The fake servers answer from fixtures. A skill that needs an adapter no overlay connects (an email
  tool, a browser, a CRM) finds it missing, as in a workspace that has not connected it.
- A fake adapter serves its whole interface, including operations a real tool answers `unsupported`
  (a CMS entry through GitHub). Give such an operation an `adapterAnswers` entry with that error.
- Fixture dates, and overlay dates not written as `{{today}}`, are absolute (around 2026-11-27); an
  eval about "today" or "this week" reads them against the real clock.
- Each run is one unattended turn; an assertion that expects the skill to wait for an answer
  can fail for that reason.
