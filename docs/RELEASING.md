# Evals and releases

The catalog's checks live in this repo and run through the `artemis` CLI:

- `artemis eval <skill>` or `artemis eval --all` runs skill evals against the fixture workspace.
- `artemis release` runs every skill's evals k times and the sealed cases, and writes a check
  record for the exact commit to `releases/<sha>.json`.
- `artemis approve <sha> --by <name>` stores a person's approval in that same record.

A catalog version ships to Quiver Hosted only when the check record and the approval exist for
the same sha. See [releases/README.md](../releases/README.md) for the record itself.

Eval and release runs call models, so they need model keys or a Claude login. Pull request CI
runs `npm test`, the CLI build, and the plugin validator without model calls. Use the local
release workflow below to create records that can be approved.

## Set up

Use Node.js 22.18 or newer. From the repository root:

```sh
npm ci
npm run build
node dist/src/cli.js --help
```

`npm run artemis -- <command>` builds and runs in one step, for example
`npm run artemis -- eval --help`.

## Run evals

Each skill's `evals/evals.json` holds three or more cases, each a prompt with plain-English
assertions. `evals/quiver-overrides.json`, when present, replaces, adds and appends assertions
for the vendored skills. Every case runs as an unattended session against the fake Quiver
serving `fixtures/workspace/`, then a second model call grades each assertion. A case passes
only when every assertion passes.

A case may set `remove_tools` (a list of Quiver tool names) to run without those tools, for
example a job that lacks the propose permission. The gateway leaves them out of that case; the
Claude Code harness uses the same case's fixture overlay (`settings.removeTools`). A skill's
evals get `propose_context_update` only when its `artemis-quiver-tools` metadata lists it.

### With model keys (the gateway, the default)

```sh
export ANTHROPIC_API_KEY=sk-ant-your-key
node dist/src/cli.js eval brief
node dist/src/cli.js eval --all
```

Each skill prints PASS or FAIL with its receipt: cost, input and output tokens, and every model
that answered. Failing assertions print with the grader's reason.

Settings come from the environment. An `artemis.config.ts` in the working directory (git
ignored; pass another file with `--config <path>`) is merged over them.

| Variable | Default | |
|---|---|---|
| `ARTEMIS_PROVIDER` | `anthropic` | `anthropic`, `openai`, `google` or `openrouter` |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_API_KEY`, `OPENROUTER_API_KEY` | none | the key for the chosen provider is required |
| `ARTEMIS_MODEL_DRAFT` | `claude-sonnet-5-5` | runs the skill |
| `ARTEMIS_MODEL_JUDGE` | `claude-haiku-5-5` | grades the assertions |
| `ARTEMIS_SPEND_PER_SKILL_USD` | `2` | stops a skill's run at this cost |
| `ARTEMIS_SPEND_PER_DAY_USD` | `20` | stops at this cost across the run |
| `ARTEMIS_SKILLS_DIR` | this repo | another catalog checkout for gateway evals |

A model with no built-in price needs one in `artemis.config.ts`:

```ts
export default {
  models: {
    provider: "openrouter",
    draft: "my-org/my-model",
    prices: { "my-org/my-model": { inputPerMTok: 1, outputPerMTok: 4 } },
  },
};
```

Node loads `artemis.config.ts` with its built-in type stripping (Node 22.18 or newer).

### With a Claude login (Claude Code)

```sh
node dist/src/cli.js eval brief --harness claude-code
node dist/src/cli.js eval --all --harness claude-code
```

`claude` must be on your PATH and signed in. Each case is a `claude -p` session with this repo as the plugin and the fake Quiver, Treg,
analytics and search-console servers over stdio, graded by a second `claude -p` call. It is
billed to the account `claude` is signed in to; no API key is needed. Harness detail, fixture
layers and its own flags (including `--plugin-dir` for another checkout) are in
[scripts/claude-code-eval/README.md](../scripts/claude-code-eval/README.md).

## Sealed cases

Sealed cases are eval cases kept outside this repo, so a change cannot be tuned to them: a
private repo, a folder on the maintainer's machine, or the `ARTEMIS_SEALED_CASES` CI secret.
`artemis release` refuses a path inside the repo.

A sealed-case file is a JSON array; a folder holds any number of such `.json` files, read in
file-name order. Cases are numbered 1, 2, 3 by position across the whole set.

```json
[
  {
    "skill": "weekly-report",
    "prompt": "Write the weekly report for buyers.",
    "assertions": ["Reads the measures from context before any numbers", "Ends with no decision"],
    "expected_output": "A scorecard against the measures, week over week."
  }
]
```

`skill`, `prompt` and at least one assertion are required; `expected_output` is optional. Point
the CLI at the file or folder with `--sealed <path>` or `ARTEMIS_SEALED_CASES`:

```sh
export ARTEMIS_SEALED_CASES="$HOME/artemis-sealed/cases"
```

Output is one line per case, its number and runs passed, and nothing else:

```
sealed 1: 3/3
sealed 2: 2/3
```

The prompt, assertions, model output and grader reasons are never printed or written to the
record, and sealed cases never write to the synth cache in `fixtures/synth/`. An invalid case is
reported by number and field name only.

## Make a release record

On a clean working tree, at the commit you want to ship:

```sh
git status --short
export ANTHROPIC_API_KEY=sk-ant-your-key
export ARTEMIS_SEALED_CASES="$HOME/artemis-sealed/cases"
node dist/src/cli.js release --k 3
```

| Flag | Default | |
|---|---|---|
| `--k <n>` | `3` | runs per case, at least 3; a case passes only when all k pass |
| `--sealed <path>` | `$ARTEMIS_SEALED_CASES` | required |
| `--harness <name>` | `gateway` | or `claude-code` |
| `--skills a,b` | every skill | narrows the run for a local look; a narrowed record cannot be approved, and `npm run check` rejects it if committed |
| `--force` | off | replace a full or approved record for the same commit |

It prints one line per skill (case id and runs passed), one line per sealed case, then the
total receipt, and writes `releases/<sha>.json` for `git rev-parse HEAD`. It exits 1 when any
case failed any run; the record is written either way, with `"passed": false`.

A release evaluates exactly this repository at HEAD, and refuses before any model call when it
cannot prove that:

- Uncommitted or untracked changes outside `releases/` stop it.
- Untracked or ignored files inside `skills/`, `adapters/` or `fixtures/` stop it, because the
  evals would read files the commit does not hold.
- `ARTEMIS_SKILLS_DIR` and `ARTEMIS_PLUGIN_DIR` stop it (unset them; they are for `eval` only),
  and it has no `--fixtures` flag: it always reads `skills/`, `adapters/` and
  `fixtures/workspace/` of the repo it runs in, which must be the git root.
- `--k` below 3 stops it.

The record stores `trees`: the git tree ids of `skills/`, `adapters/` and `fixtures/` at that
commit (`git rev-parse <sha>:skills` and so on). `artemis verify` compares them with the commit,
so a record cannot be moved onto a tree it did not check. A second run for the same commit
refuses to replace a full or approved record unless `--force` is passed.

## Approve and commit

A person reads the record and approves that exact sha:

```sh
sha=$(git rev-parse HEAD)
node dist/src/cli.js release status "$sha"
node dist/src/cli.js approve "$sha" --by "Tessa Kriesel"
git add "releases/$sha.json"
git commit -m "chore: release record for ${sha:0:7}"
```

`approve` accepts a unique prefix of at least seven characters. It refuses a sha with no
record, a failed record and a record made with `--skills`, and it refuses to replace an
existing approval unless `--force` is passed. The approval names the sha it approves.

## Verify before pinning

`artemis verify <sha>` is the two-key gate. It exits 0 only when the record for that exact sha
passed every rule (scope `"all"`, k of at least 3, every skill case and every sealed case passed
every run), carries an approval with a name for the same sha, and its tree ids match that
commit in this clone. It also reads each skill's `evals/evals.json` and `quiver-overrides.json`
at that commit and fails when the record lacks a result for any case id there, or has one for a
case that is not there. Otherwise it prints each problem and exits 1.

The record stores a sha256 of the sealed manifest (never its content). With the sealed cases at
hand, `verify` also checks the record ran exactly that set:

```sh
node dist/src/cli.js verify "$sha"
node dist/src/cli.js verify "$sha" --sealed "$HOME/artemis-sealed/cases"
```

Quiver's `skills/PINNED_VERSION` may only move to a sha that `artemis verify` accepts.
`npm run check` applies the same rules to every committed record and runs `verify` on every
approved one, so CI fails on a record that breaks them (CI checks out full history for this).
