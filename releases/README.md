# Release records

One JSON file per checked commit, named `<full sha>.json`, written by `artemis release` (or by
`artemis approve-base` for a first base) and committed to this folder. See
[docs/RELEASING.md](../docs/RELEASING.md) for how to make one.

## Two keys

A catalog version ships to Quiver Hosted only when both of these exist for the same sha:

1. **The check.** `artemis release` ran on that exact commit with a clean working tree, and
   every case in the record passed (`"passed": true`): at least 2 of 3 runs, with every safety check
   passing in all 3. It is one of:
   - a **full release** (`"scope": "all"`): every skill's evals and every sealed case;
   - a **changed-only release** (`"scope": "changed"`): the skills that changed since an approved
     base, the fixed sample when a shared piece changed, the sealed cases of those skills, and a
     sample of the other sealed cases. Every other skill's folder is byte-identical to the base.
     The record names the skills a shared change reached and left untested.
2. **The approval.** A person ran `artemis approve <sha> --by <name>`, which writes
   `"approval": { "sha", "by", "at" }` into that same file. An approval cannot be stored for a
   sha that has no record, a failed record, or a record narrowed with `--skills`.

`artemis verify <sha>` exits 0 only when both keys hold for that sha and the record's tree ids
match the commit. It works pass and fail out again from the recorded runs. For a changed-only
record it also proves the record ran exactly what the rule asks for, and that the base is
approved, back along the chain of bases. Quiver's `skills/PINNED_VERSION` may only move to a sha
`artemis verify` accepts. `npm run check` fails on any committed record that breaks the rules,
and runs `verify` on every approved one. Do not commit a record made with `--skills`.

## Runs from an earlier commit

A record may hold runs made at an earlier commit, when everything those runs depend on is identical
at both commits. `<full sha>.reused.json` then says which skills and sealed case numbers, which runs
(1 to 3) and which commit. It is not a record and no check reads it; commit it with the record. See
[docs/RELEASING.md](../docs/RELEASING.md#finished-runs-are-reused).

## Bootstrap base

A bootstrap base (`"kind": "bootstrap-base"`) is a commit a person accepted without eval
results, with `artemis approve-base <sha> --by <name> --reason "<why>"`. It exists so the first
changed-only release has a base. It never ships: `artemis verify` refuses it on its own.

| Field | Holds |
|---|---|
| `kind` | `"bootstrap-base"` |
| `sha`, `created_at` | the accepted commit and when it was accepted |
| `trees`, `skill_trees` | the commit's tree ids, as in a release record |
| `fingerprints` | each skill's eval fingerprint at that commit, as in a release record; required |
| `probe` | the probe that took them, as in a release record; required |
| `reason` | why the commit is accepted without results |
| `approval` | `{ "sha", "by", "at" }`: who accepted it, and when |

## What a release record holds

| Field | Holds |
|---|---|
| `rule` | `2`. A record without it was made under rule 1, described below |
| `sha` | the full commit id the checks ran on; the file name repeats it |
| `created_at` | when the record was written |
| `k` | runs per case, always `3` |
| `harness` | `gateway` (model keys) or `claude-code` (a Claude login) |
| `scope` | `"all"`, `"changed"`, or the skills named with `--skills` |
| `base` | changed-only: the approved commit it was compared with |
| `changed_skills` | changed-only: the skills that ran because they changed since `base` |
| `sample_skills` | changed-only: the skills that ran as the fixed sample |
| `shared_changes` | changed-only: the shared changes that made the sample run |
| `carried_over` | skills that did not run although a shared piece they use changed since they last ran |
| `never_tested` | skills no release has ever run |
| `trees` | git tree ids of `skills/`, `adapters/` and `fixtures/` at that commit |
| `skill_trees` | the git tree id of each folder under `skills/`; required on a changed-only record |
| `fingerprints` | each skill's eval fingerprint (sha256) at that commit; required on a changed-only record. `verify` recomputes and compares them |
| `probe` | `{ "version", "sha256", "commit" }`: the probe's `PROBE_VERSION`, a hash of its folder and the commit it came from. Required with `fingerprints` and on a changed-only record. `version` is at least `MIN_PROBE_VERSION`; `commit` is the record's own sha or on `origin/main`. `verify` recomputes with the probe as of `commit` |
| `configured_models` | `{ "draft", "judge" }`, the models the release ran; required. `approve` and `verify` refuse models other than `RELEASE_MODELS` in that commit's `src/release/models.ts` (or, before that file, the commit's `src/config.ts` defaults) |
| `models`, `tokens`, `cost_usd` | the receipt: every model that answered, input and output tokens, total cost |
| `skills` | per skill that ran, `passed` and `cases`. Each case has `passed`, `safety` (the positions of its safety checks, from 1) and `runs`: one string per run, `+` or `-` per check in order, or `"error"` |
| `sealed` | `count` (cases in the whole set), `cases` (per sealed case number, `passed`, `safety` as `"all"`, `"marked"` or `"none"`, and `runs` as `"pass"`, `"fail"`, `"unsafe"` or `"error"`), `passed` and `manifest_sha256` (a hash of the sealed set). A changed-only record adds `run` (the case numbers that ran) and `sample` (the sample size). Never case content |
| `passed` | every case that ran passed under the rule |
| `approval` | `null`, or `{ "sha", "by", "at" }` once approved; `sha` equals the record's |

**Rule 1 records** are from commits without `release-gate/gate.json`. They have no `rule`,
`sample_skills`, `shared_changes`, `carried_over` or `never_tested`. `cases` maps each case to a
count of passed runs, and every run had to pass. They are still verified that way.

The commit that adds a record changes only this folder. The record names the sha it checked,
not the commit that adds it.
