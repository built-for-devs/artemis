# Release records

One JSON file per checked commit, named `<full sha>.json`, written by `artemis release` and
committed to this folder. See [docs/RELEASING.md](../docs/RELEASING.md) for how to make one.

## Two keys

A catalog version ships to Quiver Hosted only when both of these exist for the same sha:

1. **The check.** `artemis release` ran on that exact commit with a clean working tree: every
   skill's evals k times and the sealed cases k times, and every case passed every run
   (`"passed": true`, `"scope": "all"`).
2. **The approval.** A person ran `artemis approve <sha> --by <name>`, which writes
   `"approval": { "sha", "by", "at" }` into that same file. An approval cannot be stored for a sha that
   has no record, a failed record, or a record narrowed with `--skills`.

`artemis verify <sha>` exits 0 only when both keys hold for that sha and the record's tree ids
match the commit. Quiver's `skills/PINNED_VERSION` may only move to a sha `artemis verify`
accepts. `npm run check` fails on any committed record that breaks the rules, and runs
`verify` on every approved one. Do not commit a record made with `--skills`.

## What a record holds

| Field | Holds |
|---|---|
| `sha` | the full commit id the checks ran on; the file name repeats it |
| `created_at` | when the record was written |
| `k` | runs per case; a case passes only when all k runs pass |
| `harness` | `gateway` (model keys) or `claude-code` (a Claude login) |
| `scope` | `"all"`, or the skills named with `--skills` |
| `trees` | git tree ids of `skills/`, `adapters/` and `fixtures/` at that commit |
| `models`, `tokens`, `cost_usd` | the receipt: every model that answered, input and output tokens, total cost |
| `skills` | per skill, `passed` and `cases`: eval id to runs passed |
| `sealed` | `count`, `cases` (sealed case number to runs passed), `passed` and `manifest_sha256` (a hash of the sealed set); never case content |
| `passed` | every skill and every sealed case passed every run |
| `approval` | `null`, or `{ "sha", "by", "at" }` once approved; `sha` equals the record's |

The commit that adds a record changes only this folder. The record names the sha it checked,
not the commit that adds it.
