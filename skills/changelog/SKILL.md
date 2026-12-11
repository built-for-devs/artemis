---
name: changelog
description: "When the person wants release notes written from the merged changes in a release, or the changelog page and CHANGELOG file brought current. Also use when they say 'write the changelog', 'release notes for 3.8', 'what shipped since the last release', 'update the changelog page', 'summarise merged PRs for developers', or casually 'whats in this release'. For the announcement, social and email around a release, see launch. For turning merge events into a launch automatically, see change-pipeline."
metadata:
  artemis-inputs: "audience, repo, version range or release tag"
  artemis-reads: "audience, voice"
  artemis-pulls: "content"
  artemis-writes: "content, decision"
  artemis-adapters: "repo, publish (optional)"
  artemis-output-type: "changelog"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Changelog

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: the audience entry (`audiences.<slug>`, else `icpDefinition`) with its `customerLanguage`, `brandVoice`, `wordsToUse` and `wordsToAvoid`.
2. **Lists.** `list_content(content_type: "changelog")` for earlier entries, to match their format and avoid repeating one.
3. **Memory.** `recall(query: "changelog", scope: "me")` and `recall(query: "changelog", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `changelog` (conventions, section 5). When there is none, offer the shipped one in `references/changelog-rubric.md`.
5. **Adapter.** Changes are read through the workspace's `repo` adapter. When it is missing, stop here and say: "This step needs repo (GitHub or GitLab). Connect one and run again." The PR after a yes needs the `publish` adapter; when it is missing then, complete the decision with an error that names it.
6. **Questions.** Ask only what Quiver and the repo didn't answer. The range starts at the newest version already in `CHANGELOG.md`; confirm it in one line: "The changelog's newest entry is 3.7.2. Write notes for everything merged since, up to tag 3.8.0?" Ask for the version number only when the range has no tag. In an unattended run do not wait: state the range in that one line as an assumption (the newest version in `CHANGELOG.md` to the default branch's head when there is no tag) and go on, reading `CHANGELOG.md` with `read` first.

## Method

Load `references/method.md` for the classification table, the entry formula and the semver check.

1. **Fix the range.** From the newest version in `CHANGELOG.md` (or the changelog page) to the target tag, or to the default branch's head when there is no tag. Read the range with the `repo` adapter: `read` for `CHANGELOG.md`, `diff(repo, base, head)` for every changed file with its patch (when there is no target tag, `head` is the default branch), and `pr(repo, number)` for each PR number the person gives or the diff names, with title, body and files. Every changed file in the diff belongs to some change; a change with no PR number is listed by its file.
2. **Read the diffs, not only the titles.** A PR titled "cleanup" can remove a flag. A PR titled "fix typo" can change a default. Classification comes from what the diff changes in the public surface.
3. **Classify each change** as user-facing or internal using the table in `references/method.md`. List every internal change in the Classification table with its reason, so a reader can disagree. A change added and reverted inside the range appears in neither.
4. **Sort user-facing changes** into Added, Changed, Fixed, Deprecated, Removed and Security. Anything that breaks existing use goes first in a Breaking changes section, whatever its category, with the action a developer must take and the version it needs. Every Breaking entry has all five parts, labelled: `Affects:`, `Before:`, `After:`, `Action:` and `Introduced in: <version>`. A changed default is Breaking when code that relied on the old value behaves differently.
5. **Write one entry per change** by the entry formula: what a developer can do now or what no longer happens, naming the exact API, flag, command or config key in code format, ending with the PR link. At most 30 words. No "improved" or "enhanced" unless the entry states what is measurably different and the PR carries the benchmark.
6. **Verify every entry against its diff.** Names, defaults, flags and behaviour in the entry must appear in the diff. Record `<path>:<line>` for each, such as `src/api/entries.ts:12`. The line comes from the hunk header: in `@@ -41,6 +41,14 @@` the hunk starts at new line 41, so count down from there, skipping `-` lines, to the line that confirms the claim; for a removed line count from the old number, skipping `+` lines, and write `<path>:<line> (removed)`. The patch always gives a line this way: never write that it has none. Fill the Verification table (template section 4) with one row per entry. A number in an entry appears only when the PR or its linked issue states it.
7. **Settle version and date.** The version is the tag. The date is the tag's date. Check the semver: a Breaking change under a minor or patch bump, or a new feature under a patch bump, is raised under Open decisions with the facts.
8. **Match the existing format.** Read the newest three entries: heading levels, date format, category names, link style, comparison links at the foot, contributor credit. Reproduce them. Do not impose Keep a Changelog on a repo that uses another layout.
9. **Compose the entry** to prepend, and the matching entry for the changelog page when the repo keeps one separately.
10. **Score and draft.** Fill `references/changelog-template.md` and score it against the rubric.

## Output

- **Deliverable.** Follows `references/changelog-template.md`, every section in order and within its word range. Match the specificity of `references/example-parchly.md`, not its lengths, product or numbers.
- **Becomes.** One content record: `save_content(content_type: "changelog", title: "<Product> <version>", body: "<the entry, markdown>", tags: ["artemis", "changelog", "<audience slug>"])` holding the entry, saved as a draft. A rerun for the same version updates the record with `update_content`.
- **Score.** Against the rubric, routed by conventions section 6. A public result becomes a decision whatever the score.
- **Ends with.** One `yes_no` decision: "Open a PR adding the <version> entry to CHANGELOG.md?", with the score, the biggest reason (the count of Breaking changes, or the lowest dimension), and the evidence link (the compare view between the two tags). The action is `{ "skill": "changelog", "params": { "content_id": "<id>", "repo": "<owner/name>", "paths": ["CHANGELOG.md"] } }`.

### The closing block

End the run with the Classification table, the Verification table, the Open decisions, the content link, a coverage line, the score and the Decisions block. The content record holds only the entry, so the final message is where a reader sees the tables. Verification is always the table, one row per entry with its `<path>:<line>`, never a sentence saying the entries were checked. For this skill:

```text
| PR | Title | Verdict | Category | Reason |
|---|---|---|---|---|
| #430 | cleanup | user-facing | Breaking | Default `limit` goes from 50 to 25 |

| Entry | Claim | Diff evidence | Result |
|---|---|---|---|
| Default limit | 50 to 25 | src/api/entries.ts:12 | confirmed |

Coverage: read 14 merged PRs and 2 commits between 3.7.2 and 3.8.0, plus the newest 3 changelog entries; no contributor credit convention found.
Score: 31/35

## Decisions
- D1 | yes_no | changelog | Open a PR adding the 3.8.0 entry to CHANGELOG.md? | recommend: yes | reason: 2 Breaking changes, each with an action, every entry confirmed in its diff | score: 31/35 | evidence: https://github.com/parchly-example/parchly/compare/3.7.2..3.8.0 | artifact: chg-0112
```

### Carrying out a yes

This mode runs only on a decision answered yes: read it with `get_decision(id)` first and stop when its answer is not yes or its status is already `done`, `failed` or completed: a finished decision never opens a second PR, and you say so and open nothing. The `repo` adapter is read only, so the PR is opened with the `publish` adapter's `open_pr_to_repo_path` (`repo`, `base_branch`, `branch`, `path` set to `CHANGELOG.md`, `content` the changelog with the entry prepended, `title`, `body`, `draft` false). Open one PR from a new branch that changes only the changelog paths, titled `docs: changelog for <version>`, with the Classification table in the PR body. Read the draft entry with `get_content(content_id)` from the decision's `action.params`. Do not merge and do not tag. Then `complete_decision(id, result_url)` with the PR URL, or `complete_decision(id, error)` when the PR could not be opened.

## Pitfalls

- Copying PR titles as entries. Titles describe the work; entries describe what changes for a developer.
- Listing dependency bumps, refactors and CI changes. They go in the Classification table, not the entry.
- Hiding a breaking change inside Changed.
- Entries that say "improved performance" with no number from the PR.
- Announcing. The changelog records; `launch` announces.
- Changing the repo's changelog format while adding to it.

## Related

- `artemis:launch`: when the release needs an announcement, social, email and community posts.
- `artemis:change-pipeline`: when merge or deploy events should trigger this skill automatically.
- `artemis:api-docs`: when a change also needs reference pages updated.
- `artemis:code-examples`: when a change means examples need updating.
