# Evals and releases

The catalog's checks live in this repo and run through the `artemis` CLI:

- `artemis eval <skill>` or `artemis eval --all` runs skill evals against the fixture workspace.
- `artemis release` runs every skill's evals k times and the sealed cases, and writes a check
  record for the exact commit to `releases/<sha>.json`.
- `artemis approve <sha> --by <name>` stores a person's approval in that same record.

A catalog version ships to Quiver Hosted only when the check record and the approval exist for
the same sha. See [releases/README.md](../releases/README.md) for the record itself.

These commands call models, so they need model keys or a Claude login. They stay off CI: CI
runs only the structural checks, the typecheck and the CLI's unit tests (`npm test`). The
`Evals` workflow runs by hand from the Actions tab and does model work only when the repo has
an `ANTHROPIC_API_KEY` secret (and sealed cases only with an `ARTEMIS_SEALED_CASES` secret);
without them it prints one line saying so and stops.

## Set up

Node 22 or newer.

```sh
npm install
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
| `ARTEMIS_SKILLS_DIR` | this repo | another catalog checkout to evaluate |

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
layers and its own flags are in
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
| `--k <n>` | `3` | runs per case; a case passes only when all k pass |
| `--sealed <path>` | `$ARTEMIS_SEALED_CASES` | required |
| `--harness <name>` | `gateway` | or `claude-code` |
| `--skills a,b` | every skill | narrows the run; a narrowed record cannot be approved |
| `--fixtures <dir>` | `fixtures/workspace` | the workspace the fake Quiver serves |

It prints one line per skill (case id and runs passed), one line per sealed case, then the
total receipt, and writes `releases/<sha>.json` for `git rev-parse HEAD`. It exits 1 when any
case failed any run; the record is written either way, with `"passed": false`.

Uncommitted changes outside `releases/` stop it before any model call, so the record always
describes a commit.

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
existing approval unless `--force` is passed. `release status <sha>` exits 0 only when the
commit is checked, passed and approved, so a deploy script can gate on it:

```sh
node dist/src/cli.js release status "$sha" && echo "ships"
```
