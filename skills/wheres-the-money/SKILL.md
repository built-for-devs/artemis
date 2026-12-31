---
name: wheres-the-money
description: "When the person wants to find which use cases in their market bring in money and what that means for the product: patterns ranked by who pays and why, what buyers ask for, each claimed differentiator tested against the evidence, ranked options with 30-day tests, and a readout per team. Runs on a use-case-harvest artifact. Also use when they say 'where's the money', 'who actually pays for this', 'is there real money in these use cases', 'what should we sell first', 'commercialize the harvest', or casually 'ok but who pays'. For setting prices and packaging, see pricing. For objectives and bets for a period, see strategy."
metadata:
  artemis-inputs: "harvest artifact, builds artifact (optional), journeys artifact (optional), product, audiences for the readout"
  artemis-reads: "positioning, audience, messaging, competitors, proof, hypotheses"
  artemis-pulls: "research, competitors"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "crm (optional)"
  artemis-output-type: "wheres-the-money"
  artemis-public: "false"
  artemis-decision: "pick_one"
---

# Where's the money

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill turns a use case harvest into a money answer. Every claim is either a sourced fact with its link, or a judgment labelled `Judgment`. A line carries one label: a sourced line holds only the fact, and a judgment may name the facts it rests on.

## Intake

1. **Harvest.** The harvest is saved with `type: "other"` and `output_type: "use-case-harvest"`; `use-case-harvest` is not an artifact type, so a list filtered by it always comes back empty. Run `list_artifacts(type: "other", limit: 100)` and take the newest artifact whose title starts `Use case harvest:`, or the one the person names. Only when that search finds none, stop: raise one `yes_no` decision, "Run use-case-harvest on <category> first?", with the action `{ "skill": "use-case-harvest", "params": { "mode": "run", "category": "<category from productCategory>" } }`, and end the run. Do this in an unattended run too: it is this skill's declared stop.
2. **Builds.** In the same list, an artifact titled "Use case builds", picked by the rule in `use-case-journeys`' `references/method.md`, Product and pattern matching: the one the person names, else this harvest's, else the newest on the product, matched to patterns by name and never by number. Matching a reworded pattern needs the other harvest opened. When the builds are from another harvest, mark each cell that uses it `(from <report link>, another harvest)` in the artifact. When there is one, its Fit by pattern section is the product-fit evidence. When there is none, or it covers no matching pattern, say so and mark product fit `not built`.
3. **Journeys.** In the same list, the artifacts whose title starts `Use case journeys:` and names this product (the whole text up to the date or ` (`), picked per pattern by the same rule: this harvest's newest report that maps the pattern, before any report from another harvest, whose cells carry the same mark. Its Rollup is the evidence for what the product lacks for that pattern: each gap with its severity. A report covers only the patterns its title block lists, and "all" in its Rollup means those. The same gap ID in two reports is one gap, and the newer report decides its status, closed included; a gap in both of its tables is open. For a pattern no report maps, say so and take what the product lacks from the builds and buyer asks alone.
4. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `messagingPillars`, `keyDifferentiators`, `competitiveLandscape`, `whyAlternativesFallShort`, `proofPoints`, `activeHypotheses`.
5. **Own revenue and pipeline.** Only from Quiver research entries and, when connected, the `crm` adapter (`list_by_stage`). A figure the team holds nowhere is `not recorded`; never assume one. Placeholder deal values are reported as placeholders, not as buyer figures.
6. **Memory.** `recall(query: "where's the money", scope: "me")` and `recall(query: "where's the money", scope: "workspace")` when the memory tools exist.
7. **Rubric.** Look up the workspace rubric for `wheres-the-money` (conventions, section 5). When there is none, offer the shipped one in `references/wheres-the-money-rubric.md`.
8. **Questions.** Ask only what Quiver didn't answer: the product to weigh, and which teams get the readout (default: engineering, product, sales or BD, marketing). Confirm the harvest, builds and journeys artifacts in one line.

## Method

Load `references/method.md` for the ranking order, the differentiator verdicts, the option fields and the labelling rule.

1. **Evidence per pattern.** For each harvest pattern, from its rows and who-pays tables only: rows, named paying customers with a stated reason to buy, public spend figures, compliance or isolation signals (a signed agreement, self-hosting, an audit need), evidence of switching for price, and product fit from the builds.
2. **Rank.** Order patterns by the rule in `references/method.md`: named paying customers with a stated reason first, then public spend, then row count; demote a pattern where sources show buyers switching vendors to cut cost. Say for each rank which line decided it. Say plainly when few sources give a price.
3. **What buyers ask for.** Every requirement the rows and the team's research name (a login or credential store, bot access, self-hosting, a compliance document, a price model), with the count, the patterns and example rows. A requirement no source names is not listed. The browser engine, the language or any feature the team assumes matters is listed only when a source names it.
4. **Test the differentiators.** For each item in `keyDifferentiators` and each claim in `messagingPillars`: the evidence for and against from the harvest, the builds, `whyAlternativesFallShort` and the competitor list, and one verdict per claim: `holds`, `parity`, `fails` or `unproven`. When a claim fails or is unproven, `create_task` to review it with the evidence; this skill proposes no context change.
5. **Options.** Three to six options. For each: who pays, the offer, the deal size with its source (or `no source`), time to first dollar (Judgment), what the product lacks for it (from builds, buyer asks and the journeys rollup when there is one), a 30-day test, and the result that kills it. Then the strongest case against the top option.
6. **What every option needs first.** The things no option can skip (a way to take payment, a contract, a compliance document, a missing feature), from the evidence.
7. **Label.** Follow the Labelling rule in `references/method.md`. Each claim is its own bullet with one label. `Sourced: <one sentence> (<link>)` is only for a sentence a reader can confirm in full by opening the link, and the link ends the bullet. Everything else is `Judgment:`, including what to do, what it means for us, and that no source exists; a judgment may name the facts it rests on. When unsure, write `Judgment:`. Headings state no claim, and no line of text introduces a list or table. Before saving, reread every bullet that starts with `Sourced:`, readout included: when it holds a second sentence or has no link, move the extra sentence to its own `Judgment:` bullet (a second **Use** line in the readout) or change the label. A revenue range appears only when the person asks for one, and only as Judgment with its assumptions.
8. **Readout per team.** For each team the person named: what to read (links to sections), what the evidence lets them say or do, and what not to claim or promise yet. Sales gets the target list (named paying customers by pattern) and what can't be sold yet; marketing gets the message the evidence supports and the claims that failed; product gets buyer asks and fit gaps; engineering gets the product problems from the builds.

## Output

- **Deliverable.** Follows `references/wheres-the-money-template.md`, every section in order and within its word range. Match the specificity of `references/example-rillway.md`, not its lengths, options or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", output_type: "wheres-the-money", title: "Where's the money: <product> <YYYY-MM-DD>", skill_used: "artemis:wheres-the-money", tags: ["artemis", "wheres-the-money", "<audience slug>"])`. A same-day rerun uses `update_artifact` with `output_type: "wheres-the-money"`. One task per differentiator that failed or is unproven.
- **Score.** Against the rubric, routed by conventions section 6. The run ends with its own decision, so the score goes in that decision and the save carries no `score`.
- **Final message.** Its literal first line is `Using: harvest <artifact id>, builds <artifact id or not built>, journeys <artifact ids or not mapped>, product <name>.` The confirmation is never left to the assumptions list. The rest fills the Final message skeleton in `references/method.md`, line for line, with no headline, recap or other block added: every finding, flag, coverage and score line in it carries one label, like the artifact. Coverage and score go here, not in the artifact.
- **Ends with.** One `pick_one` decision: "Which option gets its 30-day test first?", with the top three options as `options` (keys are lowercase slugs), the top-ranked one recommended, the line that decided the rank as the reason, and as evidence the harvest's research entry for the pattern the recommended option targets (`Use cases: <pattern>`; the harvest saves one for each of its five largest patterns, found by that title), else the harvest artifact's URL. The action is `{ "skill": "wheres-the-money", "params": { "mode": "record", "artifact_id": "<id>" } }`. The pick starts no test on its own: its carry-out only records it as a task (below).

The coverage line says which harvest, builds and journeys reports were read, which of them are from another harvest, the rows and patterns weighed, and whether the CRM was read.

## Carrying out a pick

The `decisions` skill runs this skill's carry-out with the chosen option once a person picks one. It runs only when `action.skill` is `wheres-the-money`.

- **`mode: "record"`.** Read the artifact named in `params.artifact_id` and find the chosen option's row. `create_task` titled "30-day test: <option>", holding the test, the result that kills it, who pays and what the product lacks, exactly as the artifact states them. Contact no buyer and send nothing: the test's outreach is the person's to do, through the skills that raise their own decisions. Return the artifact's URL so the `decisions` skill completes the decision with it, and print the task. On failure, return the step and the message as the error.

## Pitfalls

- Turning list prices into a market size. Who pays is what a source states.
- Ranking by row count alone; the largest pattern is often the most price-driven.
- Keeping a differentiator because the team believes it. No source, no `holds`.
- Mixing judgment into a sourced sentence, so a reader can't tell which is which.
- Quoting internal revenue or pipeline figures that no record holds.
- A readout that tells marketing to lead with a claim the evidence failed.

## Related

- `artemis:use-case-harvest`: the catalog this skill weighs.
- `artemis:use-case-builds`: the product-fit evidence.
- `artemis:use-case-journeys`: the ranked gaps per pattern, read as what the product lacks.
- `artemis:pricing`: set prices and packaging once an option is picked.
- `artemis:strategy`: turn the picked option into objectives and bets.
- `artemis:sales-enablement`: build the sales kit for the picked option.
