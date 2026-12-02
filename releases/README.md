# Release records

One JSON file per checked commit, named `<full sha>.json`, written by `artemis release` and
committed to this folder. See [docs/RELEASING.md](../docs/RELEASING.md) for how to make one.

## Two keys

A catalog version ships to Quiver Hosted only when both of these exist for the same sha:

1. **The check.** `artemis release` ran on that exact commit with a clean working tree: every
   skill's evals k times and the sealed cases k times, and every case passed every run
   (`"passed": true`, `"scope": "all"`).
2. **The approval.** A person ran `artemis approve <sha> --by <name>`, which writes
   `"approval": { "by", "at" }` into that same file. An approval cannot be stored for a sha that
   has no record, a failed record, or a record narrowed with `--skills`.

`artemis release status <sha>` prints whether a commit is checked, approved, and so ships.
Quiver Hosted's pinned catalog version moves only to a sha whose record here carries both.

## What a record holds

| Field | Holds |
|---|---|
| `sha` | the full commit id the checks ran on; the file name repeats it |
| `created_at` | when the record was written |
| `k` | runs per case; a case passes only when all k runs pass |
| `harness` | `gateway` (model keys) or `claude-code` (a Claude login) |
| `scope` | `"all"`, or the skills named with `--skills` |
| `models`, `tokens`, `cost_usd` | the receipt: every model that answered, input and output tokens, total cost |
| `skills` | per skill, `passed` and `cases`: eval id to runs passed |
| `sealed` | `count`, `cases` (sealed case number to runs passed) and `passed`; never case content |
| `passed` | every skill and every sealed case passed every run |
| `approval` | `null`, or `{ "by", "at" }` once approved |

The commit that adds a record changes only this folder. The record names the sha it checked,
not the commit that adds it.
