# Decisions method detail

## Answer grammar

| The person writes | Parsed as |
|---|---|
| "yes to 1 and 3" | D1 yes, D3 yes; every other item untouched |
| "1, 3 yes. 2 no" | D1 yes, D3 yes, D2 no |
| "all yes" | every `yes_no` item shown gets yes; `pick_one`, `answer` and `yes_with_changes` items are asked about one line each |
| "all as recommended" | every item shown gets its `recommend` value, yes or no or the option |
| "all as recommended except 4" | the same, with D4 untouched |
| "3: b", "3 option b", "go with the second one for 3" | D3 `pick_one`, option b |
| "4: we renamed the flag to --dry" | D4 `answer`, text "we renamed the flag to --dry" |
| "yes to 2 but drop the pricing line" | D2 `yes_with_changes`, note "drop the pricing line" |
| "approve the changelog post" | the single item whose question names the changelog post; ask when more than one matches |
| "no" with one item shown | that item no |
| "no" with several shown | ask which |

A `yes_no` item answered with a change note becomes `yes_with_changes`. A `pick_one` answered "yes" means its `recommend` option; read it back so the person sees which.

## The answer payload

```json
{ "choice": "yes" }
```

```json
{ "choice": "Monorepos, finally" }
```

```json
{ "text": "We renamed the flag to --dry in 4.2." }
```

```json
{ "choice": "yes", "note": "Drop the pricing line from the last paragraph." }
```

## Carry-out by type

| Type and answer | Run | Complete with |
|---|---|---|
| `yes_no` yes | `action.skill` carry-out with `action.params` and the decision id | result URL, or error plus a new `answer` decision |
| `yes_no` no | nothing | no result |
| `pick_one` | originating skill with the option | URL of what it produced |
| `answer` | originating skill with the text | URL of what it produced, or no result |
| `yes_with_changes` | originating skill with the note | the new decision's id |

The `action` object on a decision:

```json
{ "skill": "content-publish", "params": { "content_id": "cnt_91", "target": "changelog" } }
```

## Order and limits

Carry-outs run in list order, one at a time. Within a connector, one call at a time. On a 429 or a documented limit: stop that connector's carry-outs, leave its remaining decisions `answered`, and continue with decisions on other connectors. Report the reset time when the tool returns one.

## Without the decisions tools

When `list_decisions` doesn't exist, the decisions live as D-lines at the end of artifacts:

```
## Decisions
- D1 | yes_no | content-publish | Publish 'Lintwell 4.2' to the changelog as drafted? | recommend: yes | reason: matches the release notes | score: 8.6/10 | evidence: https://github.com/lintwell/lintwell/releases/tag/v4.2.0 | artifact: https://lintwell.quivergtm.dev/artifacts/art_330
```

Parse each line by the `|` separator. Answers can't be recorded; carry out a yes only after the person confirms that exact line in the session, and add a line to the artifact with `update_artifact` recording the answer and the result URL.
