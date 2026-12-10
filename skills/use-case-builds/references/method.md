# Method detail

## Pick rules

Rank the harvest's patterns by count, then by named paying customers, then by whether one of the workspace's products could do the job. Take the top three to five patterns. Within each pattern, pick the row that:

| Prefer | Over | Why |
|---|---|---|
| A stated workflow with steps | A one-line use case | The build needs something concrete to copy |
| A target the team can reach (a public site, a test account the team owns, its own app) | A customer's private system | Nobody's real data or login goes into a build |
| A stack the audience uses (from the harvest's Stack column) | The team's favourite stack | The build should meet the product the way the audience does |
| A row with a pain quote | A row without one | The pain says what "working" means |

When two products of the workspace could each do part of the job, the build uses both for their own parts and says which does what. That is the design, not a gap.

## Build spec

One spec per build, at the top of its `README.md`:

| Field | Holds |
|---|---|
| Harvest row | The pattern and row number, with the source link |
| Original | What the original team does, from the source |
| Rebuild | What this build does instead, and what it leaves out |
| Product surfaces | The APIs, SDKs, CLIs or hosted services used |
| Working means | The checks that pass when the build works (records read, file delivered, test green, alert sent) |
| Out of scope | What the build doesn't reproduce and why |

## Friction log format

`FRICTION.md` in each build folder:

| When | Build step | What I tried | Exact call | Exact response | Product or setup | Severity | Minutes lost |
|---|---|---|---|---|---|---|---|

- Write the row when it happens. Paste the call and the response as run, with keys removed.
- Do not fix it in the log. The log records; the build log decides.
- Log what works too, with severity `works`.

Severity: `blocked` (could not finish the step without a workaround or help), `slowed` (finished with extra steps or more than twice the expected time), `annoyed` (finished, worse than the audience would accept), `works`.

## Product or setup

| The event is in | Classify as | Goes to |
|---|---|---|
| The product's API, hosted service, SDK, CLI or limits | product | tracker, through `dx-notes` |
| The product's docs or examples | product (docs) | tracker or the docs repository, through `dx-notes` |
| The builder's machine, keys, network or own mistake | setup | build log only |
| A third-party tool the build uses | setup, with the tool named | build log only; the person may report it to that project |

When unsure, reproduce it on a clean setup. If it reproduces, it is product.

## Build log

```text
| Build | Pattern | Products | Status | Result |
| When | What happened | Product or setup | Next |
```

"Next" holds the issue link, "filed via dx-notes, decision <id>", or the resolution for a setup problem.

## Secret scan

Before any push, for every key value the run used:

1. Search the working tree for the raw value.
2. Search the full history (`git log -p --all`) for the raw value.
3. Repeat both for the base64 encoding of the value, and for the base64 encoding of any `user:key` pair the run sent as basic auth.

Zero hits on all searches, or nothing is pushed. Record the number of values checked and the hit count in the coverage line, never the values.
