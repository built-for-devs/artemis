---
name: sales-kit
description: "When the person wants the sales kit for an audience: deck outline, one-pager, objection handling and demo script. Also use when they say 'what do reps send after a call', 'we keep hearing the same objection', 'write the demo script', 'sales deck outline', 'something a champion can forward', or, casually, 'need sales stuff for the platform buyers'. For a deck aimed at one named prospect, see deal-deck. For cold sequences, see outreach. For public comparison pages, see competitors."
metadata:
  artemis-inputs: "audience, motion (optional), deal stage (optional), sources (optional: call notes, win-loss notes)"
  artemis-reads: "positioning, audience, messaging, competitors, voice, proof, objections, switchingDynamics"
  artemis-pulls: "research, competitors, quotes"
  artemis-writes: "artifact, context-proposal, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "sales-kit"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Sales kit

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `messagingPillars`, `keyDifferentiators`, `competitiveLandscape`, `whyAlternativesFallShort`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`, `objections`, `switchingDynamics`. When `objections`, `switchingDynamics` or `proofPoints` is empty, say which one and continue; the kit marks every claim that lacks a source.
2. **Lists.** `list_research_entries(segment: <audience slug>)`, with `source_type: "call"` entries and those titled `Win-loss: lost` first. `list_quotes` for the audience. `list_competitors`.
3. **Prior kit.** `get_artifact(title: "Sales kit")` for an earlier kit for the audience (a title match; "No artifact found" means there is none, and several matches mean you pick the one for this audience by its tags). If one exists, `get_artifact` it and treat this run as an update: keep what still holds, change what the evidence changed.
4. **Memory.** `recall(query: "sales kit", scope: "me")` and `recall(query: "sales kit", scope: "workspace")` when the memory tools exist.
5. **Rubric.** Look up the workspace rubric for `sales-kit` (conventions, section 5). When there is none, offer the shipped one in `references/sales-kit-rubric.md`.
6. **Questions.** Ask only what Quiver didn't answer: the sales motion, who sits in a typical deal, and the demo environment. Confirm what context already says in one line: "Context says the audience is platform engineers at Series B companies and the proof is the Ashdown latency result. Still right for this kit?"

## Method

Load `references/method.md` for the slide-order logic, the objection answer format and the demo script rules.

1. **Fix the buyer and the moment.** Name the champion, the evaluator and the approver for this audience, and the deal stage the kit serves. A kit for one stage per asset: the deck for the first call, the one-pager for forwarding, the objection sheet for mid-deal, the demo for evaluation. If the person asks for "everything for every stage", build the four assets for the stage with the most lost deals in the research and list the rest in Open decisions.
2. **Collect the evidence before writing.** For each asset, list the sources: the objection entries, the quotes, the switching dynamics, the proof points marked usable in sales. A claim with no source is written as a hypothesis, labelled as one, with the evidence that would confirm it. Never promote a competitor-comparison claim to a rep line without a source a buyer can check.
3. **Build the deck outline from the switch.** Order the slides by what the buyer leaves, what the switch costs and what makes them move (`switchingDynamics`), not by the product's feature tour. Each slide has the question the buyer is asking, the one claim, the proof and its source.
4. **Write the one-pager for the person who wasn't on the call.** It has to work without a presenter: the problem in the buyer's words, three reasons with proof, how it works in a sentence, what a trial looks like, and a named next step: the contact is the account owner or person named in the request, the research or context; when none is named, write the role ("your account executive") rather than a bracket. Include a data-handling line only for facts that have a source; a fact with no source is left out of the one-pager and listed under Open decisions with a `create_task`, never printed as a blank "[to confirm]". If the champion would have to explain it, cut it.
5. **Write objection handling from the objections that appear.** Also write one entry for each objection the request itself names ("reps keep getting the legal objection"), taking its words from the research quotes that match it (`list_quotes`, then search the quote text); when a matching quote exists the entry is written, never deferred to a decision. One entry per objection that appears in context or in two or more research entries. Each entry has the buyer's words, what is behind it, the answer in three beats (acknowledge, evidence, ask), the proof point it uses, and the case where the objection means the buyer is an anti-persona and the right move is to stop. Skip objections that appear once and have no source; list them in Open decisions with the evidence that would justify an entry.
6. **Write the demo script around first value.** Start from the audience's first-value moment, work back to the shortest path, and write each step as what is on screen, what the rep says, what the rep asks, and the minutes. Include the failure path for every step, the last one too (for a close step: what to say when the buyer stalls): what to say when the step breaks. Take the steps and screens from the research entries and `proofPoints`; a step that needs product detail Quiver doesn't hold is written as "to confirm in the demo environment" and gets a `create_task`, never an invented step. Ask the person nothing in an unattended run; the run still ends in the kit's own `yes_no` decision. Step 1 of the script is the first-value action itself, with something on screen; framing or discovery questions go in a "before the call" note above the script, not in a numbered step.
7. **Trace every claim.** Build the claims table: claim, source, where it is used, and whether the proof point's "where it may be used" allows sales. Remove any claim that fails.
8. **Propose what the work found.** New objections, switching dynamics or proof points that surfaced go to `propose_context_update` with the complete proposed value and a rationale citing the research entries. Call `get_context` first; never repeat an existing item.
9. **Follow-up work.** Each unsourced objection and each missing proof point becomes `create_task`, dated and imperative: "Interview two lost deals on the data-residency objection by 12 Dec."

## Output

- **Deliverable.** Follows `references/sales-kit-template.md`, every section in order and within its word range. Match the specificity of `references/example-quillbase.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Sales kit: <audience> <YYYY-MM-DD>", skill_used: "artemis:sales-kit", tags: ["artemis", "sales-kit", "<audience slug>"])`. A same-day rerun for the same audience uses `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6. Print one line per rubric dimension with its score, the total out of the rubric's own max, and the sure-yes and sure-no lines; pass `score: { value: <total>, max: <the rubric's max> }`.
- **Ends with.** One `yes_no` decision: "Publish the <audience> sales kit to the sales team as drafted?", with the score, the biggest reason, and the evidence link (the research entry behind the heaviest objection). Action: `{ "skill": "decisions", "params": { "mode": "set_status", "artifact_id": "<id>", "status": "live" } }`.

## Pitfalls

- Writing "why we win" lines from the marketing site. Those lines come from lost-deal and won-deal research or they are marked as hypotheses.
- A deck outline that follows the product's menu structure. The buyer's switch decides the order.
- Objection answers that argue. The answer acknowledges, gives evidence the buyer can check and asks a question.
- A demo script that shows every feature. It shows the path to first value and stops.
- Using a proof point outside the places its entry allows.
- Putting a competitor's pricing or customer list into a rep line without a source.

## Related

- `artemis:deal-deck`: a deck for one named prospect, built from this kit.
- `artemis:outreach`: cold sequences for a segment.
- `artemis:proposal`: a scoped proposal for a prospect.
- `artemis:rfp-answers`: answers to RFPs and security questionnaires.
- `artemis:customer-research`: interviews that feed the objections.
- `artemis:competitors`: public comparison pages.
