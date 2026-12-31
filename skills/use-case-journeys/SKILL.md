---
name: use-case-journeys
description: "When the person wants one journey map per use case pattern from a harvest, for a developer and the coding agent they drive, with every gap ranked. Each map covers the seven journey stages across the website, docs, console, CLI, SDKs and integrations, MCP and support, and marks every need exists, partial, missing or unverified. Runs after use-case-harvest and needs its artifact; use-case-builds is optional and makes the maps sharper. Also use when they say 'map the journey for each use case', 'what does a developer need for each pattern', 'journey maps from the harvest', 'where does the coding agent get stuck', or casually 'what would it take for someone to actually ship each of these on our product'. For one timed walk of the product as a stranger, see journey-audit. For which use cases bring in money, see wheres-the-money."
metadata:
  artemis-inputs: "harvest artifact, builds artifact (optional), product, patterns to map, coding agents to cover, audience"
  artemis-reads: "positioning, audience, voice, proof"
  artemis-pulls: "research, tasks, decisions"
  artemis-writes: "artifact, research, task, decision"
  artemis-adapters: "browser (optional), tracker (optional)"
  artemis-output-type: "use-case-journeys"
  artemis-public: "false"
  artemis-decision: "per-item yes_no"
---

# Use case journeys

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill follows `artemis:use-case-harvest` and, when it has run, `artemis:use-case-builds`. It turns each harvest pattern into a journey map: the seven stages from `artemis:journey-audit`, a milestone per stage, and two lanes. One lane is the developer. The other is the coding agent that developer drives to integrate the product, such as Claude Code, Cursor or Codex. The product's own runtime agent, if it has one, is not a lane. The maps and their rollup feed `artemis:wheres-the-money` as what the product lacks for each pattern.

## Intake

1. **Harvest.** The harvest is saved with `type: "other"` and `output_type: "use-case-harvest"`; `use-case-harvest` is not an artifact type, so a list filtered by it always comes back empty. Run `list_artifacts(type: "other", limit: 100)` and take the newest artifact whose title starts `Use case harvest:`, or `get_artifact` on the one the person names. Only when that search finds none, stop: raise one `yes_no` decision, "Run use-case-harvest on <category> first?", with the action `{ "skill": "use-case-harvest", "params": { "mode": "run", "category": "<category from productCategory>" } }`, and end the run. Do this in an unattended run too: it is this skill's declared stop.
2. **Builds.** In the same list, an artifact whose title starts `Use case builds:`, picked by the rule in `references/method.md`, Product and pattern matching: the one the person names, else this harvest's, else the newest on the product. When the named one is on another product, say so and ask which to use; in an unattended run, take the default and state it as an assumption. When there is one, read its builds, friction logs, product problems and Fit by pattern. A build that matches no pattern is evidence for the shared baseline only. When there is none, say so in one line and go on: the maps are drafted from the harvest, the docs and live checks, and every need only a build could show is `unverified`. A rerun after the builds enriches the maps (method step 1).
3. **Earlier maps.** In the same list, every earlier artifact on the same product whose title starts `Use case journeys:`. The product name is the whole text between `Use case journeys: ` and the date or ` (`, so "Rillway Mobile" is not "Rillway". When there is one, this run is a rerun: read each one's title block, gap table and closed gaps, because gap IDs are one series per product (`references/method.md`, Gap IDs). Compare each pattern with the newest report that maps the same pattern, by name.
4. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`) with its `customerLanguage`, `brandVoice`, `wordsToAvoid`, `proofPoints`.
5. **Lists.** `list_research_entries(product_signal: true, limit: 200)` (paged as conventions section 13 says), keeping feedback records (a `productNote` that starts `feedback;`) and the builds' research entry, for friction already known. `list_tasks` for open tasks and `list_decisions` for earlier decisions, so a fix already queued or asked about is cited instead of raised again (`references/method.md`, Asking about a gap).
6. **Memory.** `recall(query: "use case journeys", scope: "me")` and `recall(query: "use case journeys", scope: "workspace")` when the memory tools exist.
7. **Rubric.** Look up the workspace rubric for `use-case-journeys` (conventions, section 5). When there is none, offer the shipped one in `references/use-case-journeys-rubric.md`.
8. **Adapters and tools.** Call `get_integrations` once and read the `browser` and `tracker` entries, and list the session's search and fetch tools. A fetch tool or the `browser` adapter runs the live checks (method step 3); without either, those needs are `unverified` with the reason. The `tracker` adapter links friction to issues with `find_issue` and `get_status`; without it, friction carries only the links the builds already recorded, and new gaps say `no tracker searched`. Both are optional: a missing one is a line in Coverage, not a stop.
9. **Questions.** The harvest answers which patterns to map: all of them, unless the person names some. State that as the plan. Ask only what the harvest and Quiver don't answer: which product to map when the workspace has more than one (default: the one in `positioningStatement`), which of its parts to weigh for fit (default: every one the harvest's pattern table names) and which coding agents to cover (default: Claude Code, Cursor and Codex). In an unattended run, take the defaults and state each as an assumption.

## Method

Load `references/method.md` for the surfaces, the status and evidence rules, the starting point research order, the scenario and thought quality tests, and the rollup rules. The seven stages, their start and stop events, the severity scale and the ranking rule are `journey-audit`'s, in that skill's `references/method.md`. Use them by reference; do not redefine them.

1. **Frame the run.** List the patterns to map, the products weighed, the coding agents covered, and the evidence: the harvest, the builds (or "not built"), the docs and pages to check live, the feedback records and the tracker. On a rerun, keep every earlier gap's ID, keep the evidence keys when the run updates the same report, add what is new, and change a status only with new evidence. Report changed statuses, new gaps and closed gaps in Coverage.
2. **Key the evidence.** Give each source a key: `E1` the harvest (rows cited as `#N`), `E2` the builds, then the docs, the product's public pages, the live checks and the feedback records. Builds are `B01`, `B02` and so on, in the builds artifact's order. Gaps get their IDs in step 10, by the Gap IDs rule in `references/method.md`; until then, cite them by a short name.
3. **Check the surfaces live.** For each surface in `references/method.md`, check what a stranger and a coding agent meet today, from public pages and any test account the team owns. Use a fetch tool or the `browser` adapter: request the docs home, `/llms.txt`, a docs page with `.md` appended, the install command's target, the CLI's release page, the MCP endpoint without credentials, and the status or changelog page. Record each check with its URL, the date and what the tool returned: the status code and headers when it gives them, and the first line of text or "no page text". Never fill in what it did not return. A need that only the missing part could settle is `unverified`, with "the fetch tool returns no status" as the reason. Never sign in to anything the team doesn't own, and never type into a payment form.
4. **Write the shared baseline.** One table: each surface, what the developer meets, what the coding agent meets, each with a status and evidence. The maps cite this table instead of repeating it, and add only what differs for their pattern.
5. **Write each map's header.** One map per pattern, in the harvest's order and with the harvest's own number, also when only some patterns are mapped (P3 stays P3). The header holds, in order: Scenario, Starting points, Developer, Environment, Job to be done, Entry path, Product fit, Harvest rows, Builds.
   - **Scenario.** One lead harvest row, the one with the richest workflow and pain, plus one or two supporting rows. Concrete: who does the work, which sites or systems, what files or records move, the volume and cadence, today's stack, who waits on the result, and the constraint. Use the source's own pain wording. Apply the scenario test in `references/method.md`.
   - **Starting points.** What each team in the pattern ran or did before it chose the vendor in its source, across every row in the pattern, grouped with a count per starting point. Each row's entry is sourced (the quote and link), `Likely: <state>; <basis>`, or `Unsure` with what was checked. Research each row in the order in `references/method.md`. Never write "not stated", and never infer a starting point from the vendor a team ended up choosing: that is where it ended up, not where it started. When the harvest already has a Starting point column, check each entry against the same rules and keep it when it passes.
   - **Developer, Environment, Job to be done, Entry path.** From the pattern's rows: role, stack and experience; where the code runs, who is present and what tools are already there; the job in one sentence; and which surface the developer and the coding agent enter through (SDK, CLI, MCP, API).
   - **Product fit.** One line per product weighed: `fits`, `partial` or `no`, with the reason and the evidence.
6. **Set the milestones.** For each stage, word `journey-audit`'s stop event for this pattern's job ("one unattended run reads the record and stores the file"). Set all seven before filling the grid, and do not move one after seeing the evidence.
7. **Fill the grid.** One row per stage, in journey order, with these columns: Milestone, Developer thinks and asks, Developer needs, Coding agent needs, Friction, External touchpoints.
   - **Developer thinks and asks.** First person, in this scenario's voice, using the source's pain wording. Apply the thought test in `references/method.md`. First Value and Adoption thoughts name the walls the builds hit, or, without builds, the walls the harvest rows' pain describes.
   - **Developer needs.** Grouped by surface: website, docs, console or dashboard, CLI, SDKs and integrations, MCP, support.
   - **Coding agent needs.** What the agent the developer drives needs to integrate the product: docs it can fetch as markdown or through `llms.txt`, a skill or rules file, an MCP install with sign-in that works without a browser, CLI output it can parse, errors it can act on, examples it can copy, and tool scopes that are safe to grant. Never the product's runtime agent.
   - **Friction.** Severity from `journey-audit`'s scale, the gap ID, and the tracker link. Map build severities as `references/method.md` says.
   - **External touchpoints.** Places outside the product the developer meets at that stage: search, a framework's docs, a package registry, a forum, a vendor comparison.
8. **Split by starting point.** When starting points change what is asked or needed, split First Impression and Onboarding Setup by starting point: one italic label per starting point, with its own thinks, asks and needs. Starting points that ask and need the same thing at that stage share one label that names them all. Leave a stage unsplit when every starting point asks the same thing.
9. **Mark every need.** Each need carries one status, `exists`, `partial`, `missing` or `unverified`, and evidence: a build, a gap ID or an evidence key. Use the status rules in `references/method.md`. A need checked live cites that check's key. A need nobody could check is `unverified` with what blocked the check, never left blank and never guessed.
10. **Roll up.** Group same-cause friction across maps into one gap. For each gap: the gap with its evidence in one line, surface, the earliest stage it appears, the worst severity any pattern meets, the patterns it blocks ("all", meaning every pattern this report maps, when it is in the shared baseline), evidence links and a suggested owner (docs, product, CLI, MCP, SDKs, website, console, support). Rank with `journey-audit`'s ranking rule, with the tie-breaks in `references/method.md`. Then give the IDs: the product's first report numbers its gaps by rank; every other run keeps each known gap's ID, whatever its rank is now, and gives a new gap the next number no report has used. Cite the final IDs in every map. Under the table: the top ten as fixes (fix, what it unblocks, the cost seen, owner), the gaps per surface, and where the coding agent lane breaks first.
11. **Route new gaps.** For each gap with no tracker link, search the tracker with `find_issue` by symptom and area when the adapter is connected; a match records its link and `get_status`. A confirmed product problem with no match goes to `artemis:dx-notes`, which drafts the ticket and raises its own decision. This skill creates no tracker issue itself.
12. **File research.** First, `list_research_entries(limit: 200)` for an entry with exactly the artifact's title (Output, Becomes), and when it exists, save nothing if the rollup is unchanged, else one more entry titled `<the artifact's title>, update <n>` with only the new, changed and closed gaps in `raw_notes`. Entries are never updated. When none exists, `save_research_entry(title: <the artifact's title>, source_type: "other", raw_notes: <the ranked rollup with its evidence links>, product_signal: true, product_note: "use-case-journeys; <n> gaps; <n> blockers; patterns: <slugs>")`. The `product_note` does not start with `feedback;`, so feedback skills do not count the team's own maps as developer voices.
13. **HTML view, when asked.** When the person asks for an HTML view and the session can write files, render the saved markdown as one HTML file: one section per pattern with the seven stages as columns and the lanes as rows, solid boxes for `exists`, dashed for `partial`, `missing` and `unverified`, plus the rollup. Render it from the markdown and never edit it on its own; the artifact is the source. Give the person the file path.
14. **Before you save.** Check each line and fix the one that fails: one map per pattern; every map's header has all nine lines; every scenario passes the scenario test; every pattern's starting points cover every row with counts that add up to the row count, each sourced, `Likely:` with a basis or `Unsure` with what was checked, none "not stated" and none taken from the chosen vendor; seven stages per map, each with a milestone; every thought passes the thought test; every need has a status and evidence; the coding agent column names no runtime agent need; every friction entry has a severity and a gap ID; the rollup is ranked, with surface, stage, severity, patterns and owner on every gap; on a rerun, every known gap has the ID it had and no closed gap's ID goes to a different gap; no person is named, only roles.

## Output

- **Deliverable.** Follows `references/use-case-journeys-template.md`, every section in order and within its word range. Match the specificity of `references/example-rillway.md`, not its lengths, product or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", output_type: "use-case-journeys", title: "Use case journeys: <product> <YYYY-MM-DD>", skill_used: "artemis:use-case-journeys", tags: ["artemis", "use-case-journeys", "<audience slug>"])`. When only some of the harvest's patterns are mapped, the title names them: `Use case journeys: <product> (<pattern slugs>) <YYYY-MM-DD>`. A same-day rerun uses `update_artifact` with `output_type: "use-case-journeys"` only on a report with the same scope: the same product, harvest, audience and patterns, read from its title block. Any other scope is a new artifact, so mapping one pattern never replaces the full report. When a report with another harvest or audience already has that title today, add what differs in the parentheses. One research entry from step 12; the `dx-notes` artifacts and decisions step 11 raises.
- **Score.** Against the rubric, routed by conventions section 6. The decisions below carry the score, so the save carries no `score`. When no decision is raised, the save carries `score: { "value": <total>, "max": <rubric max> }`.
- **Ends with.** Up to ten `yes_no` decisions, one per top fix not already queued or asked about: "Create a task to <the fix> (<surface>, <severity>, blocks <patterns>)?", with the score, the cost seen, and the evidence link for the gap. Recommend yes for every Blocker and for any gap that blocks three or more patterns.
  - **The task is in the decision.** Raise the decisions after the save. The `action` is `{ "skill": "use-case-journeys", "params": { "mode": "task", "product": "<product slug>", "harvest_id": "<harvest artifact id>", "gap_id": "<G-id>", "artifact_id": "<id>", "task": { "title": "<the fix, imperative>", "description": "Gap: <product slug>/<G-id>\n<the gap, the patterns it blocks by name, the evidence links>", "priority": "<high for a Blocker, medium for Slow, low for Rough>" } } }`. The `summary` shows the task's title, description and priority exactly as they are in `params.task`, so a yes approves that task whatever a rerun does to the report.
  - **Ask once.** Check first, by the table in `references/method.md`, Asking about a gap. It holds the `idempotency_key` and what to do with a gap already asked about, answered or failed.

### The closing block

End the run with the artifact link, a coverage line, the score and the Decisions block, as in conventions section 12. For this skill:

```text
Coverage: mapped 3 patterns from harvest uch-0003 and builds ucb-0002 (3 builds); 14 harvest rows researched for starting points (9 sourced, 4 likely, 1 unsure); 11 live checks with the session's fetch tool; tracker searched for 4 gaps; browser adapter not connected.
Score: Scenario 5, Starting points 4, Stage coverage 5, Two lanes 4, Status 5, Severity and ranking 4, Rollup 5, Fact discipline 5 = 37/40 (9.3/10). Sure yes: met. Sure no: none. Shape: strong scenarios and rollup; the coding agent lane rests on docs and live checks because the builds record no coding agent.

## Decisions
- D1 | yes_no | use-case-journeys | Create a task to decide on a self-hosted or in-network option (product, Blocker, blocks P2 and P3)? | recommend: yes | reason: the only Blocker; two rows rule out hosted only | score: 37/40 | evidence: https://rillway.example/pricing | artifact: ucj-0001
```

### Carrying out an answer

This mode runs only on a decision whose `action.skill` is `use-case-journeys`. Read it with `get_decision` first, and go on only when its `status` is `answered`. A `no` creates nothing.

**A yes.**

1. **Check the task.** When `params.task` is missing or differs from the task in the decision's `summary`, create nothing and `complete_decision(id, error: "task does not match the summary")`. Never take the fix from the artifact: a rerun may have changed the report since the person answered.
2. **Look for it.** `list_tasks(artifact_id: params.artifact_id, include_closed: true)` for a task in any status whose description has the line `Decision: <this decision's id>`; step 3 always links the task to that artifact. Then `list_tasks()` for an open one, linked to any report, whose description has this task's `Gap:` line. Either is already the result: create nothing and go to step 4 with its URL.
3. **Create it.** `create_task` once with `params.task` as it stands and `artifact_id: params.artifact_id`. Add only a last line to the description, `Decision: <this decision's id>`, and the due date from the answer's note when it has one. Before a retry, do step 2 again.
4. **Complete.** `complete_decision(id, result_url)` with the task's URL, or `complete_decision(id, error)` when the task could not be created. When this call itself fails, leave the decision `answered`: the next carry-out finds the task in step 2. A decision completed with an error is `failed` and never reopens; the next run on the gap asks again.

**A yes with changes** (the answer's `choice` is `yes_with_changes`, which a person's comment on a pending decision also produces). Create no task. Apply the note to the task, raise it as a new `yes_no` decision with the same `params` and the key from `references/method.md` plus `:after-<this decision's id>`, then `complete_decision(id, note: "redrafted, new decision <new id>")`.

## Pitfalls

- Inferring a starting point from the vendor a team chose. The vendor in a customer story is where the team ended up.
- Writing "not stated" for a starting point instead of researching the full story, the company's site and the repository's first commits.
- A thought that fits any map ("I want this to be easy to set up"). It says nothing about the scenario.
- Putting the product's runtime agent in the coding agent lane.
- Marking a need `exists` from a docs page alone when a build or a live check shows otherwise.
- Copying the shared baseline into every map instead of citing it.
- Merging stages, or folding Expansion and Advocacy into one row.
- Naming a person from a call, a review or an issue. Roles only.
- Creating tracker issues or tasks without a decision answered yes.
- Renumbering known gaps on a rerun. Decisions, tasks and other reports cite the old IDs.
- Updating the full report from a run that maps only some patterns. It drops the other maps.

## Related

- `artemis:use-case-harvest`: the patterns and rows each map starts from.
- `artemis:use-case-builds`: the builds whose friction and fit sharpen the maps.
- `artemis:wheres-the-money`: reads the rollup as what the product lacks for each pattern.
- `artemis:journey-audit`: the seven stages, the severity scale and the ranking rule, and a timed walk of the product as a stranger.
- `artemis:dx-notes`: drafts each new product problem as a ticket.
- `artemis:agent-readiness`: whether AI assistants and their crawlers can read the site, as a twenty-check audit.
