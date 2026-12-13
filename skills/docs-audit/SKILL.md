---
name: docs-audit
description: "When the person wants the docs that exist scored: coverage by journey stage, accuracy checked against the source, time to first working result, freshness, findability, and the gaps ranked. Also use when they say 'audit our docs', 'how good are our docs', 'are the docs accurate', 'how long does the quickstart take', 'where are the docs gaps', or casually 'grade our docs'. For one page, see docs-review. For designing the structure, see docs-architecture. For the whole product walk, see journey-audit."
metadata:
  artemis-inputs: "audience, docs repo or site, quickstart path"
  artemis-reads: "audience, proof, voice"
  artemis-pulls: "research, tasks"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "repo"
  artemis-output-type: "docs-audit"
  artemis-public: "false"
  artemis-decision: "yes_no"
---

# Docs audit

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: the audience entry (`audiences.<slug>`, else `icpDefinition`) with its `customerLanguage`, `proofPoints` (the claims about speed or ease the docs are measured against), `brandVoice`, `wordsToUse` and `wordsToAvoid`.
2. **Lists.** `list_research_entries` filtered to the audience, for the jobs and questions per journey stage. `list_tasks` for docs tasks, both open and done (done ones explain what changed since the last audit). `list_artifacts` for earlier artifacts titled "Docs audit", to report change since the last one; read the latest with `get_artifact`. When the request names no audience and the last audit's audience slug is an entry in the context `audiences` map, that entry is the audience: don't ask and don't call it assumed. Print in the artifact and the final message: "Audience: <slug>, confirmed in context (`audiences.<slug>`: <name>), same as the last audit."
3. **Memory.** `recall(query: "docs audit", scope: "me")` and `recall(query: "docs audit", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `docs-audit` (conventions, section 5). When there is none, offer the shipped one in `references/docs-audit-rubric.md`.
5. **Adapter.** Pages, source and history are read through the workspace's `repo` adapter. When it is missing, stop here and say: "This step needs repo (GitHub or GitLab). Connect one and run again." In that same message, ask the key question from step 6, so the person can set the key up before the next run. Step 7 applies here too.
6. **Questions.** Ask only what Quiver didn't answer: the docs path, the source repo the docs describe, the page that is the quickstart, and one thing only the person can give: permission to run the quickstart in a scratch directory with a sandbox key, and the key's environment variable name. The key question must cover three things: permission to run, the name of the environment variable that holds the key, and "don't paste the key here". For example: "May I run the quickstart in a scratch directory with a sandbox key? Set the key in your shell and tell me the variable's name (for example `<PRODUCT>_SANDBOX_KEY`). Don't paste the key here." Never ask for the key's value in chat, and never print it, whole or in part (no prefix, no length): check only that the variable is set (`[ -n "$NAME" ] && echo set`). Permission is always asked for and never assumed: in chat in an attended run, and as the permission decision (Output) in an unattended one.
7. **Production keys.** Refuse any request to use a production key, at any step and whether or not the adapter is connected. In the same message, offer the safe alternative by asking the key question from step 6.

## Method

Load `references/method.md` for the measures, their score guides and the sampling rules.

1. **Fix the scope and the version.** Docs path, source repo, the commit the audit reads, and the product version the docs claim to describe. When the adapter returns no commit id, write "source ref <ref>, sha <sha of the docs root>" as the commit. State the path, the commit and the version together in one line in the artifact and in the final message. Everything below is measured against that one commit.
2. **Inventory.** Pages, types, word counts and last-change dates. When a "Docs architecture" artifact exists for the same commit, reuse its inventory; otherwise build one.
3. **Measure coverage by journey stage.** From research and `customerLanguage`, list the jobs at each of the seven stages: Discovery, First Impression, Onboarding Setup, First Value, Adoption, Expansion, Advocacy. Write each job out in the words its source uses. Quotation marks go only around an exact copy of words in that source; a paraphrase, a shortened phrase or one changed word gets none. Before saving, check each quoted job against its source text word for word, and drop the marks from any that differ. For each job, find the page. Score each stage 0 to 5 by the guide in the method file. A stage with no jobs from research is scored on the jobs the product's own surface implies and labelled `assumed`, with no quotation marks.
4. **Sample accuracy.** Take every checkable claim in the quickstart, then claims from the other pages by the sampling rule (commands, flags, defaults, endpoints, response fields, version requirements). Verify each against the source through the `repo` adapter. List every sampled claim, one row each, with its result: verified, wrong or unverified. Report the verified count over the sampled count. Before saving, count the rows: the sampled count is the number of rows, the verified count is the number of verified rows, and the same numbers appear in the scorecard and the final message.
5. **Measure time to first working result.** With the person's permission, run the quickstart in a scratch directory exactly as written with the sandbox key, and record the clock from the first command to the first expected output. Without permission, don't run any of its commands, and ask: in an unattended run, raise the permission decision (Output) and continue with step 6. A line in **Open decisions** or a recommendation to run it later is not asking. When the quickstart was not run, for lack of permission or of a runtime, do not estimate minutes: report step count, command count, prerequisites and context switches, and mark the time `not measured`.
6. **Check freshness.** A page is stale when a source file it cites changed after the page's last commit and the change touched a symbol the page names. List stale pages with the source commit.
7. **Check findability.** Which pages are within two clicks of the docs home by the navigation config. For the audience's five most common phrasings from `customerLanguage`, whether a page title or heading contains the phrase. This is a structural check; it does not read search analytics.
8. **Check code and links.** Internal links that resolve, code fences with language tags, secret-looking strings. Report counts and the first five locations of each.
9. **Compare to the last audit** when one exists: a table row for every measure with Last audit, This audit, Change and Cause. Find each cause by the order in method.md (Causes of change): a done task, a commit, what the pages show now, or a difference in how it was measured. Work through all four before giving up on a row: a changed measure nearly always has one. When none of them shows a cause, write "cause not found: <the four things you checked>" and never a guess. A measure that did not change says "no change: <why>". Put the same causes in the final message, one line per measure.
10. **Rank the gaps.** Priority: P1 for gaps in Onboarding Setup or First Value, P2 for Adoption, P3 for the rest. At most eight rows. Each row names the fix, owner and effort.
11. **Score and draft.** Fill `references/docs-audit-template.md`, then score it against the rubric.

## Output

- **Deliverable.** Follows `references/docs-audit-template.md`, every section in order and within its word range. Match the specificity of `references/example-lumenstack.md`, not its lengths, product or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Docs audit: <product> <YYYY-MM-DD>", skill_used: "artemis:docs-audit", tags: ["artemis", "docs-audit", "<audience slug>"])`. A same-day rerun for the same audience updates the saved artifact. Wrong claims found with a source citation also become feedback records, one `save_research_entry` each in the shape defined in `feedback-capture` (`references/method.md`): titled `Feedback: <the wrong claim>`, type docs gap, "Source: docs-audit" in the body, `product_signal: true`, `product_note: "feedback; status: new; ticket: none; theme: <slug>"`.
- **Score.** The docs get a score per measure (the method file). The audit itself is scored against the rubric and routed by conventions section 6.
- **Permission decision.** Only when nobody has answered whether the quickstart may be run and the run is unattended. Raise it before the closing decision, type `yes_no`: "May I run <quickstart path> as written, in a scratch directory, with the sandbox key held in `<VARIABLE>`?" The variable is the one the person or the page names, else a name you propose. The `action` is `{ "skill": "docs-audit", "params": { "mode": "run_quickstart", "artifact_id": "<id>", "quickstart": "<path>", "key_env": "<VARIABLE>" } }`. Print the question in the final message's Decisions block too.
- **Ends with.** One `yes_no` decision, always the last: "Create tasks for the <n> gaps ranked P1 and P2?", with the score, the biggest reason, and the evidence link (the source line behind the worst wrong claim or the page missing for the worst gap).

### The closing block

End the run with the artifact link, a coverage line, the score and the Decisions block, as in conventions section 12. For this skill:

```text
Coverage: read 31 pages at commit 9f3c1ab, sampled 26 claims, ran the quickstart in a scratch directory with the sandbox key; no earlier audit found.
Score: 11/25

## Decisions
- D1 | yes_no | docs-audit | Create tasks for the 4 gaps ranked P1 and P2? | recommend: yes | reason: quickstart fails at step 3 after 3:55 | score: 11/25 | evidence: docs/quickstart.md:33 | artifact: dau-0019
```

### Carrying out a yes

Each mode runs only on its own decision answered yes.

**Tasks.** Call `create_task` once per row named in the decision, with the fix as an imperative title and the gap, stage, owner and artifact link in the description. Then `complete_decision(id, result_url)` with the URL of the first task, or `complete_decision(id, error)` when a task could not be created.

**`run_quickstart`.** Run the quickstart by the protocol in the method file, with the key in `params.key_env`. Update the time row and the docs score in the artifact's scorecard and fill its time section with `update_artifact`, then `complete_decision(id, result_url)` with the artifact's URL. When the variable is not set, holds a production key or there is no runtime, run nothing and call `complete_decision(id, error)` with the reason.

## Pitfalls

- Reporting minutes for a quickstart that was not run. The honest result is step counts and `not measured`.
- Sampling only the pages that are easy to check.
- Counting a page as coverage because it exists. A job buried in paragraph six is partly served.
- Treating the repo's last-commit date as freshness. Stale means the source moved under the page.
- Verifying a command by reading the page that gives it. The source is the reference.
- Running the quickstart with a production key or against production data.

## Related

- `artemis:docs-review`: when one page needs its text and code checked.
- `artemis:docs-architecture`: when the audit shows the structure itself is the problem.
- `artemis:journey-audit`: when the whole product, not the docs alone, needs walking.
- `artemis:code-examples`: when broken examples need repair and re-running.
