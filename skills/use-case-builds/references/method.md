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

Before any push, run both scans on the working tree and the full history.

**Known values.** For every key value the run used:

1. Search the working tree for the raw value.
2. Search the full history (`git log -p --all`) for the raw value.
3. Repeat both for the base64 encoding of the value, and for the base64 encoding of any `user:key` pair the run sent as basic auth.

**Patterns.** Keys the run never used (a person pasted one in, a teammate's key in a copied example) are not in the known-values list, so also:

1. Run a secret scanner when one is installed: `gitleaks detect --source . --log-opts="--all"` (or `gitleaks git` on newer versions) covers the tree and history; `trufflehog git file://.` is the alternative.
2. When none is installed, search the tree and history for the key prefixes the product's docs and the build's other services document (for example `sk_live_`, `ghp_`, `AKIA`), and for assignments to names such as `api_key`, `secret`, `token` or `password` with a literal value in `.json`, `.env`, `.yaml`, `.toml` and source files. Say in the coverage line that no scanner was installed.

Zero hits on all searches, or nothing is pushed. A pattern hit that is a placeholder (`<your-key>`, `xxx`, an env var name) is checked and cleared by reading it; say so. Record the number of values checked, the scanner used and the hit count in the coverage line, never the values.

## When the scan finds a key

1. **Stop.** Raise no push decision.
2. **Rotate.** Tell the person, first and plainly, to rotate the key in the provider's console now. It has been written to disk and may be in an editor history, a sync folder or a backup; removing it from git does not make it safe. Name the provider and the file, never the value.
3. **Move it.** Put the reference in the environment or the secret store (`process.env.<NAME>`, `os.environ["<NAME>"]`), add the file it was in to `.gitignore` when the file only holds secrets, and remove the value from the working tree.
4. **History needs a yes.** When the key is in a commit, rewriting history changes and deletes commits, so it needs a person's yes. Only the local branch the run made, never pushed, is ever rewritten.
   - In a session, ask the person directly: "Rewrite the history of <branch> to remove the key from <n> commits?", with the command shown (`git filter-repo --replace-text <file of values>` or an interactive rebase that edits those commits). This is the same in-session confirmation the skill uses for its picks: the person is present and answers before anything runs. Run it only on a yes, and record "history rewrite approved in session" in the coverage line. A no leaves history as it is and raises no push decision.
   - In an unattended run, or when the branch was already pushed, rewrite nothing. Raise one `yes_no` decision, "Rewrite the history of <branch> to remove a key from <n> commits?", whose action is a `handoff` with the exact commands as `params.text` and the repository URL as `params.target_url`; the person runs them and gives back the branch URL, which completes it. End the run with no push decision. The next run starts with step 5's rescan, and the push decision comes back only at zero hits. A pushed key is exposed whatever happens to history; the rotation in step 2 is what protects it.
5. **Rescan.** Run both scans again. Only at zero hits does the push decision come back.
