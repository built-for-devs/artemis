# Product sync method detail

## Fields this skill may propose to

| Field | Kind | Op | Item or value | `replaces` copies |
|---|---|---|---|---|
| `proofPoints` | list | `add` new shipped facts; `correct` one stale item | `{ "claim", "evidence" }` | `claim` |
| `keyDifferentiators` | text in most workspaces | `correct` with the complete new `value`, keeping every sentence still true | full text | none |
| `keyDifferentiators` | list, when the workspace stores it as one | `add`, or `correct` one item | the shape `get_context` shows | the item's text |
| `activeHypotheses` | list | `add` only | `{ "hypothesis", "status": "untested", "evidence" }` | none |
| `objections` | list | `correct` only, when an `answer` states a product fact the repo shows is stale | the full corrected object | `objection` |

Every other field is read for comparison only. A claim that would change `positioningStatement`, `productCategory`, `coreProblem`, `messagingPillars`, `competitiveLandscape` or `whyAlternativesFallShort` becomes an `activeHypotheses` item when it is positioning-level, or is reported as skipped with "outside product-sync's fields; see context-proposal".

Never touched, whatever the repo says: `icpDefinition`, `audiences`, `brandVoice`, `customerLanguage`, `wordsToUse`, `wordsToAvoid`. A company's own README is not customer language and not evidence about its buyers.

## What counts as a claim

| Kind | Counts | Does not count |
|---|---|---|
| Shipped capability | "Replay any event from the API (`POST /v1/events/{id}/replay`)" in docs; "Added: Terraform provider" in a release | "We plan to add", "Roadmap", "beta", "preview", "experimental", an open issue |
| Numeric limit | "Payloads up to 1 MB", "Retries for 72 hours" | "Handles huge payloads" |
| Platform or integration | "Official SDKs: Go, Python, TypeScript"; "Runs on ARM64" | A community plugin the docs say is unofficial |
| Deprecation or removal | "Removed: dashboard replay"; "v1 API deprecated, removed on 2027-03-01" | A deprecation warning for an internal module |

When the README and a release disagree, the newer dated source wins only when it says so plainly ("removed", "changed to"); otherwise the claim is unclear and skipped.

## Evidence strings

- File: `owner/name@<ref>:<path>`, where `<ref>` is the branch, tag or commit read (`main` when the default branch was read), plus the exact line, trimmed to 200 characters.
- Release: `owner/name@<tag>`, plus the exact line from its notes.
- Pasted text: the path and ref or tag the person gave; when they gave none, `pasted by <who>, <date>`.

A proposal's `rationale` names the evidence string, quotes the line in double quotes and ends with the score: `Scored <n>/10.` The `evidence` key of a `proofPoints` item holds the evidence string.

## Already there

Compare meaning, not wording. "Ordered delivery per endpoint" in `keyDifferentiators` already covers a docs line "Events to one endpoint are delivered in order". Search every read field, including objection answers and `learnings`, before calling a claim new.

## Worked example

Context `keyDifferentiators` (text): "Ordered delivery per endpoint. Replay from the dashboard or API. Signed payloads by default."

Release `relaywire/relaywire-core@v5.0.0` notes: "Removed: dashboard replay. Replay is available through the API and CLI."

This contradicts context. One proposal:

```json
{
  "field": "keyDifferentiators",
  "op": "correct",
  "value": "Ordered delivery per endpoint. Replay from the API or CLI. Signed payloads by default.",
  "what_is_wrong": "Context says replay works from the dashboard; v5.0.0 notes say \"Removed: dashboard replay.\"",
  "rationale": "relaywire/relaywire-core@v5.0.0: \"Removed: dashboard replay. Replay is available through the API and CLI.\" Scored 8.7/10."
}
```

## Dedupe rules

The rule never queues a duplicate. It is the same rule as SKILL.md Method step 5.

| Matches | Action |
|---|---|
| A pending proposal with the same item or value | always drop; report "pending as <log id>", even when a newer release repeats the fact |
| A pending proposal on the same item, where a newer release supports different text (the fact changed again) | propose the new text; the rationale names the pending proposal it supersedes |
| A rejected proposal with the same item or value | drop, unless a release published after the rejection date is the evidence; then propose and say so in the rationale |
| A change applied in `get_context_history` that the claim would undo | skip as unclear; report the version |

## Budget

About 15 file reads per repo and 40 tool calls in the run, counting context reads. Order the reads so that what is skipped is least likely to matter: README, then the docs tree, then releases, then docs pages by how product-facing their titles are. A tool result cut short ("truncated", `next_offset`) is read once more only when the cut part is likely to hold a claim (a limits table).
