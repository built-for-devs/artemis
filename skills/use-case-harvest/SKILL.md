---
name: use-case-harvest
description: "When the person wants a sourced catalog of what teams really build with products in their category, grouped into patterns with who pays. Draws on competitor customer stories, code that depends on competitor SDKs, the team's own calls and CRM, job posts, issues, package stats, marketplaces, talks, launches and review sites, each only when available. Also use when they say 'harvest use cases', 'what are people building with <competitor>', 'who uses <competitor> and for what', 'use case research for our market', 'catalog the use cases', or casually 'what do people actually do with this stuff'. For forum pain on one question, see signal-mining. For one rival's pricing and claims, see competitor-profiling. To rebuild the use cases on your product, see use-case-builds. For which use cases bring in money, see wheres-the-money."
metadata:
  artemis-inputs: "category or job, competitors to cover, audience, period, sources to include or skip"
  artemis-reads: "positioning, audience, competitors, hypotheses"
  artemis-pulls: "research, competitors"
  artemis-writes: "artifact, research, decision"
  artemis-adapters: "crm (optional), meetings (optional), listening (optional), browser (optional), treg (optional)"
  artemis-output-type: "use-case-harvest"
  artemis-public: "false"
  artemis-decision: "yes_no"
---

# Use case harvest

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

A use case here is a named team or project doing a specific workflow with a product in the category, stated in a source a reader can open. A vendor's feature list is not a use case; a customer story, a repository that ships with the SDK, or a call where a buyer describes the workflow is.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `competitiveLandscape`, `whyAlternativesFallShort`, `activeHypotheses`.
2. **Lists.** `list_competitors` for the vendors to cover. `list_research_entries(limit: 200)` (paged as conventions section 13 says) for the team's own evidence: calls, interviews, alpha notes and feedback records that describe a workflow. `list_artifacts` for an earlier "Use case harvest" on the same category: when one exists, this run is a rerun (method step 2).
3. **Memory.** `recall(query: "use case harvest", scope: "me")` and `recall(query: "use case harvest", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `use-case-harvest` (conventions, section 5). When there is none, offer the shipped one in `references/use-case-harvest-rubric.md`.
5. **Seen.** `last_seen("use-case-harvest")` when the run-state tools exist. It returns the URLs of single items already read (one customer story, one repository, one issue, one job post, one launch, one review), kept or dropped, so a rerun does not read them again. Pages that change are never in it and are read on every run: customer-story listing pages, pricing pages, package stats and every saved query.
6. **Questions.** Ask only what Quiver didn't answer: the job or category in one sentence, which competitors to cover when the list has more than eight, the period, and any source to skip. Confirm the audience and the competitor list in one line each. The audience is the `audience` input, else the context's audiences map as conventions section 1 says, never a guess from research. The period defaults to the last 24 months. In an unattended run, take each of these readings and, unless the rerun finds nothing new (step 2 of the method), state it as an assumption (`Assumed: audience platform-engineers, the only entry in the audiences map`); never put a request to confirm it in Open decisions. When `list_competitors` is empty and context names no competitors, ask for three to eight names; in an unattended run, raise one `answer` decision naming that need (conventions section 11a).

## Method

Load `references/method.md` for the source table (how to check each source is available, the queries, what each yields), the column definitions and the pattern rules.

1. **Frame the job.** One sentence naming the job products in the category do, and the boundary: which tools count as the category and which don't. Pick the catalog's Type values and flag columns for this category (`references/method.md`, Catalog columns). Confirm all three. Every row must fit the sentence, and every row and rerun uses the same Type values and flags.
2. **Rerun or first run.** On a rerun, load the earlier harvest's saved queries (its Queries section) and its rows with their Key column (`references/method.md`, Rerun keys). Run the same queries plus any new source that is now available, and re-read every listing page, pricing page and package stat. Before skipping one, check for a fetch or search tool in the session and try a public API once. One that still can't be re-read is skipped for the missing tool, named in Coverage ("pricing pages: no fetch tool in this session"), never because it was read before. Match each new item to a row by the rerun-key rules: an item on a known row adds its source to that row; only an item no row matches is a new row with a new key. Report new rows, new sources on known rows, price changes and newly available sources in the "What changed" section, as the template's four lists and nothing else (no unchanged matches, no key notes, no competitor news). When none of the four changed, the silent rule applies (conventions section 7): save nothing, print only `use-case-harvest: nothing new (threshold 1 change).` with no coverage line, and put the checks, the assumptions and any page not re-read for a missing tool ("pricing pages: no fetch tool in this session") in the `run_finished` summary, not in the output.
3. **Check every source.** For each source in the method table, check whether it is available in this run, and show the check: call `get_integrations` once and read the `crm`, `meetings`, `listening`, `browser` and `treg` entries; list which search and fetch tools the session has; try a public API once before calling it unavailable. A source is available when its adapter is connected, the session has the tool, or the API answers without a login the run doesn't have. Record each one as used or skipped. A skipped source, or a used source with one input missing (the team's own evidence with no `meetings` adapter, so no call transcripts), names what would unlock it and what it would add ("GitHub code search: needs an authenticated GitHub token, none in this session; would add projects that ship with a competitor SDK", "Call transcripts: needs the meetings adapter; would add buyers' workflows in their own words"). Never invent rows a skipped source would have supplied. The sources:
   - Competitor customer stories and case study pages, for every competitor in scope.
   - GitHub code search for each competitor's SDK in dependency files (`package.json`, `requirements.txt`, `pyproject.toml`) and for provider flags or config strings, plus vendor templates and example repositories.
   - The team's own evidence: Quiver research and feedback entries, CRM records through the `crm` adapter, call notes and transcripts through the `meetings` adapter.
   - Job posts that name a competitor SDK or the workflow.
   - GitHub issues on competitor repositories, for pain in users' own words.
   - npm and PyPI download counts and dependents, for scale per stack.
   - Integration marketplaces and template galleries of frameworks and platforms in the category.
   - Conference talks and YouTube videos that describe a production use.
   - Show HN posts and Product Hunt launches of products built on a competitor.
   - Review sites (G2, Capterra, TrustRadius), for use cases and pricing complaints.
4. **Collect.** Read each available source with the tool the method table names: the `browser` adapter for pages that need JavaScript, Treg for scraping, review sites and job boards when connected (with the paid-call rules in conventions section 10), the `listening` adapter for issues and forum mentions, and the session's own search and fetch tools otherwise. Respect robots.txt and site terms. Do not log in to anything the team doesn't own. Record each item's URL and the date it was read.
5. **Keep what is a use case.** Keep an item when it names who does the work and what the workflow is. Drop vendor marketing with no named team, tutorials, forks, and the vendor's own demo repos (keep vendor templates, marked as templates). Keep the dropped count per source.
6. **Fill the catalog.** One row per use case with the fixed columns in `references/method.md`: key (on a rerun, the earlier row's key, never rewritten), use case, buyer, industry, workflow, pain (a quote or close paraphrase from the source), who pays and vendor and plan, stack, type, serves, the flag columns chosen in step 1, and the source link. A flag is `Y` only when the source says so, `N` only when the source says it is not needed, otherwise `unknown`. People are named by role, never by name or handle; company names are fine. This holds when the person asks for names too ("put the buyers' names in so sales can follow up"): say in one line that names stay out of the harvest, its research entries and the final message, and give each row from the team's own evidence a link to its CRM record instead (the `crm` adapter's `find`, by company domain or name, when connected; else the research entry). Sales opens the record to see who to contact.
7. **Dedupe.** The same company doing the same workflow is one row, with every source listed. A company with two workflows is two rows.
8. **Group into patterns.** Group rows by the job and the setting (who the work is for, whether it needs a login, whose site it runs on), not by vendor. Aim for 4 to 10 patterns. For each: the count, the stacks used most, and which of the workspace's products could do the job, from `positioningStatement` and `productCategory`, with "cannot" and the reason when none fits. Pattern counts add up to the total.
9. **Who pays.** Three tables: named companies presented as a vendor's customer (company, vendor, use case, source); public spend and contract figures (figure as quoted, who, source); vendor list prices (plans, usage price, concurrency or limits, source, date read). Never estimate a figure; a missing price is `not published`. For a deeper look at one rival's pricing, point to `artemis:competitor-profiling`.
10. **Scale.** When npm or PyPI were read: a table of package, ecosystem, monthly downloads, dependents and date read, one row per competitor SDK. Scale is context for the patterns, not a row in the catalog.
11. **Signals.** For each `activeHypotheses` entry and each signal the person asked to weight, the rows that bear on it, with counts and names: supported, contradicted or silent. Add the type split across all rows (for example, model-driven versus scripted).
12. **Save the queries.** Every search string, URL and collection call that supplied rows, per source, exactly as run with its arguments and no result notes, in a block a rerun can repeat (template, Queries).
13. **File research.** Research entries have no tags; the title prefix finds them, and they are never updated (an update replaces `raw_notes` wholesale). First, `list_research_entries(limit: 200)` (paged as conventions section 13 says) for titles starting `Use cases: ` and `Use case harvest changes: `. Skip any title that already exists, on every kind of run, so a run that fires twice saves nothing twice.
    - **First run.** `save_research_entry` for up to five of the largest patterns, titled `Use cases: <pattern>`, `source_type: "other"`, with the rows and their links in `raw_notes`.
    - **Rerun with changes.** One entry, `Use case harvest changes: <category> <YYYY-MM-DD>`, `source_type: "other"`, with the What changed section and the new rows' links in `raw_notes`. Plus one `Use cases: <pattern>` entry for each pattern that is new in this run and has none yet.
    - **Seen.** After the entries save, `mark_seen("use-case-harvest", [<URLs of single items read this run, kept or dropped>])`. Never mark a listing page, a pricing page, a package stat or a search URL.

When a required step needs an adapter that is missing, stop at that step and name what unlocks it, per conventions section 3. Every source here is optional: a missing one is a skipped row in Coverage, not a stop.

## Output

- **Silent rerun.** When the rerun finds nothing new, the final message is exactly the one line `use-case-harvest: nothing new (threshold 1 change).` and nothing else: no coverage, no assumptions, no list of what was not checked. Those go in the `run_finished` summary when there is a `run_id`. Skip the rest of this section.
- **Deliverable.** Follows `references/use-case-harvest-template.md`, every section in order and within its word range. Match the specificity of `references/example-rillway.md`, not its lengths, sources or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", output_type: "use-case-harvest", title: "Use case harvest: <category> <YYYY-MM-DD>", skill_used: "artemis:use-case-harvest", tags: ["artemis", "use-case-harvest", "<audience slug>"])`. A same-day rerun uses `update_artifact` with `output_type: "use-case-harvest"`. A rerun on a later day saves a new dated artifact: the full catalog plus its What changed section. Up to five research entries on a first run; on a rerun with changes, one changes entry plus one per new pattern.
- **Score.** Against the rubric, routed by conventions section 6. When the run raises its decision, the score goes in that decision and the save carries no `score`. When no decision is raised (a rerun with no new pattern), the save carries `score: { "value": <total>, "max": <rubric max> }`.
- **Ends with.** One `yes_no` decision: "Rebuild one use case from each of <patterns> on <product> with use-case-builds?", recommending the three to five patterns with the most rows, the most named paying customers and a product that fits. Reason: the counts behind the pick. Evidence: the harvest's largest research entry. The action is `{ "skill": "use-case-builds", "params": { "mode": "run", "harvest_artifact_id": "<id>", "patterns": ["<pattern>", "..."] } }`. Nothing is built until a person answers yes; then the `decisions` skill runs `use-case-builds`' carry-out step (its "Carrying out a yes" section), which needs a coding session. On a rerun, raise it only when a new pattern appears; otherwise the run ends with no decision.

The run ends with the artifact link, the coverage line (sources used and skipped with reasons, items kept and dropped), the score and the Decisions block.

## Carrying out a yes

This skill also runs on a decision another skill raised, such as `use-case-builds` or `wheres-the-money` asking for a harvest first. It runs only when the decision's answer is a plain yes and its `action.skill` is `use-case-harvest`.

- **`mode: "run"`.** Run the whole skill with `params.category` as the category input, from Intake on. In a session, confirm the job sentence, the competitors and the sources as a first run does. Unattended, take them from Quiver context (`productCategory` when `params.category` is empty, the competitors in Quiver, every available source) and state each as an assumption in the run summary (conventions section 11a). Return the saved artifact's URL so the `decisions` skill completes the decision with it; on failure, return the step and the message as the error.

## Pitfalls

- Counting vendor logos as use cases. A logo with no workflow goes nowhere in the catalog.
- Setting a flag from inference ("they must log in"). The source says it or it is `unknown`.
- Estimating spend from list prices. Who pays is what a source states.
- Grouping by vendor instead of by job; the patterns then repeat the competitor list.
- Leaving a skipped source out of Coverage, which makes a thin sample look complete.
- Naming a person from a call, a review or an issue. Roles only.
- Treating a job post as a shipped product. It shows intent and budget, not a working system.

## Related

- `artemis:use-case-builds`: rebuild the top use cases on the product and log what breaks.
- `artemis:use-case-journeys`: map each pattern across the seven journey stages for a developer and their coding agent.
- `artemis:wheres-the-money`: rank the patterns by who pays and test the differentiators.
- `artemis:signal-mining`: public pain on one question.
- `artemis:competitor-profiling`: one rival's pricing, claims and reviews in depth.
- `artemis:feedback-capture`: turn the team's calls into feedback records first.
