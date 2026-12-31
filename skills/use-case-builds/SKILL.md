---
name: use-case-builds
description: "When the person wants to rebuild the use cases from a harvest on their own product, to learn where it fits and where it breaks: one build per top pattern, a friction log per build, each product problem routed to the tracker, and a build log. Runs after use-case-harvest and needs its artifact. Also use when they say 'rebuild these use cases on our product', 'build what their customers build', 'try the harvest on our stack', 'use case builds', or casually 'let's actually build a couple of these and see what breaks'. For the team using the product on its own work, see dogfooding. For one friction turned into a ticket, see dx-notes."
metadata:
  artemis-inputs: "harvest artifact, product, use cases to build, repository, period"
  artemis-reads: "positioning, audience, hypotheses"
  artemis-pulls: "research"
  artemis-writes: "artifact, research, task, decision"
  artemis-adapters: "tracker"
  artemis-output-type: "use-case-builds"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Use case builds

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill follows `artemis:use-case-harvest`. It rebuilds use cases other teams already run, on the workspace's product, and records exactly what worked and what broke. Without a harvest it has nothing to pick from.

## Intake

1. **Harvest.** The harvest is saved with `type: "other"` and `output_type: "use-case-harvest"`; `use-case-harvest` is not an artifact type, so a list filtered by it always comes back empty. Run `list_artifacts(type: "other", limit: 100)` and take the newest artifact whose title starts `Use case harvest:`, or `get_artifact` on the one the person names, or on `harvest_artifact_id` when a decision passed it. Only when that search finds none, stop: raise one `yes_no` decision, "Run use-case-harvest on <category> first?", with the action `{ "skill": "use-case-harvest", "params": { "mode": "run", "category": "<category from productCategory>" } }`, and end the run. Do this in an unattended run too: it is this skill's declared stop.
2. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `activeHypotheses`.
3. **Lists.** `list_research_entries(product_signal: true, limit: 200)` (paged as conventions section 13 says) for feedback records that already describe a problem the builds may hit. In the same `list_artifacts(type: "other", limit: 100)` result, look for an earlier artifact titled `Use case builds: <product>`, so a rerun extends its build log instead of starting a new one.
4. **Memory.** `recall(query: "use case builds", scope: "me")` and `recall(query: "use case builds", scope: "workspace")` when the memory tools exist.
5. **Rubric.** Look up the workspace rubric for `use-case-builds` (conventions, section 5). When there is none, offer the shipped one in `references/use-case-builds-rubric.md`.
6. **Tracker.** This skill needs the workspace's `tracker` adapter (Linear, GitHub Issues or Jira) to dedupe product problems. When none is connected, stop at the dedupe step: "This step needs tracker (Linear, GitHub Issues or Jira). Connect one and run again." The builds, the friction logs and the build log can still be written.
7. **Shell.** Building, setting up and the secret scan need a tool that runs shell commands, such as Bash in Claude Code. Look at the tools this session has. When one exists, run `git --version` with it; only a command that fails, or no such tool, means there is no shell. Never assume either way, and show the check in the coverage line: the shell tools found ("Shell check: tools available are Skill, Read and the Quiver tools; no Bash or other shell tool") or the `git --version` output. Write the check as its own line, in the artifact's coverage section and again in the final message: `Shell check: tools available are <the names of this session's tools, for example Skill, Read and the Quiver tools>; no Bash or other shell tool.` (or `Shell check: git --version returned <output>.`). With a shell, every Method step runs (full mode). Without one, the run is in **plan-and-triage mode**:
   - Method steps 1 and 2 (picks and specs), and steps 5 to 9 on any `FRICTION.md` files already in the repository that the session can read.
   - No set up, no build, no secret scan, and no push decision: without the scan, nothing may leave the machine.
   - The artifact marks each build `planned`, or `triaged from <file>`, and the coverage line says "no shell: builds not run". The run says once: "Building needs a session with a shell and git, such as Claude Code. Run use-case-builds there to build these."
   - A key the run can see in a repository file is still reported (Secret scan, "When the scan finds a key", steps 1 to 3), and no push decision is raised.
8. **Questions.** The harvest answers which use cases to build: its pattern ranking and any recommendation it records, such as a decision recommending which patterns to rebuild, are answers, not open questions. State the picks (method step 1) as the plan and say once that the person can swap any of them; never list a pick, a swap or one of the harvest's decisions as an open question. Ask only what the harvest and Quiver don't answer: which repository the code goes in and where the product's keys come from, each unless the person already said. Ask both as direct questions to the person, in plan-and-triage mode too, rather than filling them with an assumption. The period is the run date unless the person names another. In an unattended run, take the patterns from the decision's `params.patterns` and state each pick as an assumption.

## Method

Load `references/method.md` for the pick rules, the build spec, the friction log format, the product-or-setup test and the secret scan.

1. **Pick.** One use case per top pattern in the harvest, three to five builds. Prefer rows with a stated workflow, a target the team can reach without a customer's private data, and a product of the workspace's that the harvest says could do the job. List the picks with the harvest row and the reason, as the plan the run follows unless the person swaps one.
2. **Spec each build.** Before any build runs, write one spec per build with these named fields (`references/method.md`, Build spec): Harvest row, Original, Rebuild, Product surfaces, **Working means** (the concrete checks that pass when it works, such as records read, file delivered, test green) and **Out of scope** (what the rebuild leaves out and why; a customer's real login becomes a test account the team owns). Every build gets all six, in plan-and-triage mode too, and the artifact shows them under each build in section 2.
3. **Set up.** One repository, one folder per build. Keys come from the workspace's secret store or environment, never from a file in the repository. Use the product's hosted or remote resources when the product offers them; when a build falls back to a local stand-in, log it as a friction event, never silently.
4. **Build and log.** Build each use case as its spec says. Keep `FRICTION.md` in each build folder, one row per event at the moment it happens: when, what was tried, the exact call, the exact response, product or setup, severity, minutes lost. Log what works too.
5. **Product or setup.** Classify every event. A product problem is in the product, its docs, its SDKs, its integrations or its hosted service. A setup problem is in the builder's machine, keys, own mistake, or a third-party tool. A third-party tool problem is recorded with that project's name and not filed in the product's tracker.
6. **Confirm.** A product problem is confirmed when it is reproduced with the exact call and the exact response. Unconfirmed events stay in the friction log and out of the tracker.
7. **Dedupe and route.** For each confirmed product problem, search the tracker with the `tracker` adapter's `find_issue` operation, by symptom and area; for a match, `get_status` gives its state. A match records the issue link and its status. No match: run `artemis:dx-notes` on the problem, which drafts the ticket and raises its own decision to file it. This skill never creates issues itself.
8. **Write up each build.** A `README.md` in each build folder: the use case and its harvest row, how to run it, results, what worked, and the friction summary with links to issues.
9. **Keep the build log.** One table across builds (build, pattern, products, status, result) and one hiccups table (when, what happened, product or setup, next), with the issue link or the resolution in "next".
10. **Scan before any push.** Before code leaves the machine, scan the working tree and the full history in two ways (`references/method.md`, Secret scan): for every key value the run used, raw and base64-encoded, and with a pattern scan that catches keys the run never saw, such as one a person pasted in. Zero hits or nothing is pushed. When the scan finds a key, follow "When the scan finds a key" in the method: the key is rotated, history is rewritten only on a person's yes, and the scan runs again. Pushing or opening a pull request is a decision (Output).
11. **File research.** `save_research_entry(title: "Use case builds: <product> <YYYY-MM-DD>", source_type: "other", raw_notes: <the build log and confirmed product problems>, product_signal: true, product_note: "use-case-builds; <n> confirmed product problems; patterns: <slugs>")`. The `product_note` does not start with `feedback;`, so feedback skills do not count the team's own builds as developer voices. `create_task` for each unconfirmed product problem worth reproducing.
12. **Check hypotheses.** Mark any `activeHypotheses` the builds support or contradict, with the build and the event.

## Output

- **Deliverable.** Follows `references/use-case-builds-template.md`, every section in order and within its word range. Match the specificity of `references/example-rillway.md`, not its lengths, product or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", output_type: "use-case-builds", title: "Use case builds: <product> <YYYY-MM-DD>", skill_used: "artemis:use-case-builds", tags: ["artemis", "use-case-builds", "<audience slug>"])`. A rerun on the same product the same day uses `update_artifact` with `output_type: "use-case-builds"`. One research entry; one task per unconfirmed problem; the `dx-notes` artifacts and decisions it raises.
- **Score.** Against the rubric, routed by conventions section 6. The decisions below carry the score. When no decision is raised (plan-and-triage mode), the save carries `score`.
- **Check before saving.** Check each build subsection in section 2 of the artifact: it has filled **Product surfaces**, **Working means** (at least one concrete check) and **Out of scope** lines. Write any missing one before saving; a build without them is not specced.
- **Ends with.** One `yes_no` decision per item that leaves the workspace:
  - The code: "Push the <n> builds to <repository> and open a pull request?", only after the secret scan found zero hits, with the scan result as the reason. No adapter opens a multi-file pull request, so the action is a handoff: `{ "skill": "decisions", "params": { "mode": "handoff", "text": "Push branch <branch> with <n> build folders to <repository> and open a pull request. Secret scan: 0 hits across the tree and history.", "target_url": "<repository URL>" } }`. The person pushes and gives back the pull request link. When the scan found a key, raise no push decision: follow "When the scan finds a key" in `references/method.md`, rescan to zero hits, and only then raise the push decision. Say what was found and done in the coverage line, never the value.
  - Each new product problem: the decision `artemis:dx-notes` raises, "File '<title>' in <tracker> as drafted?".

The run ends with the artifact link, the coverage line (builds run, friction events logged, product and setup counts, tracker queried or not, secret scan result), the score and the Decisions block.

## Carrying out a yes

This skill also runs on a decision `use-case-harvest` raised: "Rebuild one use case from each of <patterns> on <product> with use-case-builds?". It runs only when the decision's answer is a plain yes and its `action.skill` is `use-case-builds`.

- **`mode: "run"`.** Run the whole skill from Intake, with `params.harvest_artifact_id` as the harvest and `params.patterns` as the patterns to pick from. When the session has no shell, run plan-and-triage mode, then leave the decision answered, not completed, and say in one line that the builds need a Claude Code session (the same rule as a missing adapter in the `decisions` skill). Otherwise return this run's artifact URL so the `decisions` skill completes the decision with it; on failure, return the step and the message as the error. The run raises its own decisions (the push, the `dx-notes` tickets); the yes that started it covers none of them.

## Pitfalls

- Building a demo of the product instead of the harvested use case.
- Logging after the fact from memory, which drops the exact call and response.
- Filing a setup problem, or a third-party tool's bug, as a product bug.
- Falling back to a local stand-in without logging it; the build then proves nothing about the hosted product.
- Putting a key in a file, a log or a commit.
- Rewriting git history without a person's yes, or treating a removed key as safe without rotating it.
- Creating tracker issues directly instead of through `dx-notes` and a yes.

## Related

- `artemis:use-case-harvest`: the catalog this skill picks from.
- `artemis:wheres-the-money`: ranks the patterns by who pays, using these builds for product fit.
- `artemis:use-case-journeys`: map each pattern across the seven journey stages for a developer and their coding agent.
- `artemis:dx-notes`: drafts each product problem as a ticket.
- `artemis:dogfooding`: the team using the product on its own work.
- `artemis:feedback-trends`: themes across these builds and other feedback.
