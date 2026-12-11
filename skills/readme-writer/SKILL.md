---
name: readme-writer
description: "When the person wants a README or a quickstart page written or rewritten so a new developer reaches a first working result as fast as possible, with every command checked against the repo. Also use when they say 'write the README', 'rewrite our README', 'improve the quickstart', 'make the repo easier to start with', 'nobody can get this running', or casually 'our readme is bad'. For the whole docs set, see docs-audit. For reference pages, see api-docs. For a runnable starter project, see sample-app."
metadata:
  artemis-inputs: "audience, repo, kind (README or quickstart)"
  artemis-reads: "positioning, audience, voice, proof, messaging"
  artemis-pulls: "research"
  artemis-writes: "artifact, decision"
  artemis-adapters: "repo"
  artemis-output-type: "readme"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# README writer

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`) with its `customerLanguage`, `messagingPillars`, `keyDifferentiators`, `brandVoice`, `wordsToUse`, `wordsToAvoid` and `proofPoints`.
2. **Lists.** `list_research_entries` filtered to the audience, for the first thing they try to do and the errors they report.
3. **Memory.** `recall(query: "README", scope: "me")` and `recall(query: "README", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `readme` (conventions, section 5). When there is none, offer the shipped one in `references/readme-rubric.md`.
5. **Adapter.** The repo is read, and the result is delivered as a PR, through the workspace's `repo` adapter. When it is missing, stop here and say: "This step needs repo (GitHub or GitLab). Connect one and run again."
6. **Questions.** Ask only what Quiver didn't answer: which repo and path, and whether this is a repo README or a quickstart page for the docs. Confirm in one line: "Context says the audience is backend engineers and the first job is getting a background job to run. Write the first success around that?"

## Method

Load `references/method.md` for the section order, length limits and the first-success test.

1. **Read the repo before writing.** The manifest (`package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`), scripts and task files (`Makefile`, `justfile`, package scripts), CI workflow files for the runtime versions actually tested, the `examples` directory, the test commands, the license, `CONTRIBUTING`, and the existing README. Note what the existing README does well so the rewrite keeps it.
2. **Choose the first success.** The smallest sequence of commands that gives the audience a visible result for the job in `coreProblem`. Five commands or fewer. When the product needs an account or key, prefer a local or sandbox mode if the repo has one; when it has none, the first success includes the signup step and says so in the opening. List the options considered and why each was skipped.
3. **Verify every command.** A command goes in the README only when the manifest, a task file, a CI workflow, the source's `--help` strings or the examples show it. A flag is confirmed from the source that parses it. Runtime and tool versions come from `engines`, `requires-python`, the `go` directive or the CI matrix. A command that cannot be confirmed is left out of every code block and every sentence, Troubleshooting included (a system package such as `build-essential` that no repo file names counts), including the binary's path (use the installed command name from the manifest or source), and raised under Open decisions, one line per command left out, naming the command and what would confirm it. That includes every command in the existing README that the new one drops for lack of proof, such as a copy or install step: before saving, list the old README's commands one by one and confirm each is either in the new README or has its own Open decisions line. Expected output is copied only from a test or a source string.
4. **Write the opening in 50 words.** What it is, who it is for, the problem it removes, in the audience's words from `customerLanguage`. Nothing above it except the project name; at most three badges below it. The same text answers an assistant that reads only the top of the page.
5. **Write First success next.** Prerequisites with versions in one line, the commands in one fenced block each step needs, and the exact expected output. The reader should see a result before reading anything else.
6. **Write Usage, Configuration and links.** Two or three of the most common tasks from research, each a short block. Every error in the research entries goes in a Troubleshooting section, with the error text as reported and its fix; a quickstart page has the same section with the three most common. A configuration table (name, default, what it does) only from the source's own defaults. Links to docs, issues, the changelog and where to ask questions. Contributing and license each get one line and a link.
7. **Check every claim.** A statement about speed, size, scale or ease is kept only when it is in `proofPoints` or in a cited source. Comparisons with named alternatives are left to `comparison-page`.
8. **Check length.** A README stays under about 250 lines. Anything longer moves to the docs, and the README links to it. A quickstart page can run longer but has one path.
9. **Diff against the existing README.** List each section kept, changed, moved or removed, with the reason. Anything that other tools read (badges for CI status, install snippets used by package registries) is kept or listed.
10. **Score and draft.** Fill `references/readme-template.md` and score it against the rubric.

## Output

- **Deliverable.** Follows `references/readme-template.md`, every section in order and within its word range. Match the specificity of `references/example-sablewick.md`, not its lengths, product or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "README: <repo> <YYYY-MM-DD>", skill_used: "artemis:readme-writer", tags: ["artemis", "readme-writer", "<audience slug>"])`, holding the full file text. A same-day rerun for the same repo updates the saved artifact.
- **Score.** Against the rubric, routed by conventions section 6. A public result becomes a decision whatever the score.
- **Ends with.** One `yes_no` decision: "Open a PR adding this README to <repo>?", with the score, the biggest reason, and the evidence link (the manifest or CI file that fixed the prerequisites). The action is `{ "skill": "decisions", "params": { "mode": "adapter", "adapter": "publish", "operation": "open_pr_to_repo_path", "payload": { "repo": "<owner/name>", "base_branch": "<the repository's default branch>", "branch": "docs/readme-first-success", "path": "README.md", "content": "<the full README text>", "title": "docs: rewrite README for first success", "body": "<the Changes table>", "draft": false } } }`, with the summary showing the payload in full (conventions section 9). The `repo` adapter only reads; the PR is opened by the `publish` adapter.

### The closing block

End the run with the artifact link, a coverage line that names each command left out, the score and the Decisions block, as in conventions section 12. For this skill:

```text
Coverage: read Cargo.toml, src/cli.rs, CI workflow and the existing README; 5 of 6 commands confirmed, 1 left out (`<command>`, not in the source).
Score: 35/40

## Decisions
- D1 | yes_no | readme-writer | Open a PR adding this README to sablewick-example/sablewick-cli? | recommend: yes | reason: first success in 5 commands, every command confirmed | score: 35/40 | evidence: Cargo.toml:5 | artifact: rdm-0044
```

### Carrying out a yes

The `decisions` skill carries out a yes, only on a decision answered yes: through the `publish` adapter's `open_pr_to_repo_path` it opens one PR from a new branch that changes only the README path, with the payload exactly as the decision's summary shows it. It does not merge. It then calls `complete_decision(id, result_url)` with the PR URL, or `complete_decision(id, error)` when the PR could not be opened. When asked to carry out a yes on a README decision in this skill, do the same: read the decision first, check it is answered yes, and use that payload.

## Pitfalls

- Writing from the product's marketing copy instead of the repo. The README describes what the code does.
- A first success that needs six tools installed. Count the prerequisites as steps.
- Commands copied from an older README without checking them against the manifest.
- Badges, a table of contents and a logo above the one-line description.
- Claims such as "blazing fast" or "production ready" with nothing behind them.
- Rewriting every section when the existing quickstart was right.

## Related

- `artemis:sample-app`: when the first success needs a whole starter project.
- `artemis:code-examples`: when the examples directory needs running and keeping current.
- `artemis:docs-review`: when a doc other than the README needs a style and code check.
- `artemis:agent-readiness`: when the question is whether assistants can read the repo's front page and site.
