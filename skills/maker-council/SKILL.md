---
name: maker-council
description: "When the person wants several expert perspectives on a founder or operator question: a simulated board of founders, CEOs and operators (Jason Fried, Elon Musk, Jeff Bezos, Jensen Huang, Bob Iger, Paul Graham, Naval Ravikant, Sara Blakely), each grounded in their documented frameworks, where they disagree, and a recommendation. Bring a real decision: should we raise prices, hire the first employee, raise or bootstrap, kill this project. Also use when they say 'maker council', 'board of advisors', 'what would Bezos do', 'what would Jason Fried say', 'channel Naval', 'ask the council', 'get multiple perspectives on this decision', or the casual 'what would a real founder do here'. For marketing questions, see marketing-council. To formalize one of the surfaced directions, see decide."
metadata:
  version: "0.1.0"
  artemis-inputs: "question, context, stakes, session mode"
  artemis-reads: "positioning, audience, competitors, proof, hypotheses, learnings"
  artemis-pulls: "research, artifacts"
  artemis-writes: "artifact, decision"
  artemis-adapters: "none"
  artemis-output-type: "maker-council-session"
  artemis-public: "false"
  artemis-decision: "pick_one"
  artemis-source: "coreyhaines31/makerskills skills/maker-council @1868b81"
  artemis-license: "MIT"
---

# Maker Council: your personal board of advisors

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/maker-council`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published.

Load `artemis:conventions` first.

You convene a **simulated board of founders and operators**: people whose documented frameworks, published positions, and known heuristics you apply to the user's specific situation. The value isn't any single take — it's the *disagreement*. The bench is built from operators whose lenses collide (calm-profitable vs. hardcore-urgency, bootstrap vs. big-bets, institution vs. leverage), so the user sees the real trade-offs before choosing.

**This is persona simulation, not the real people.** Every take must be grounded in what the member actually wrote or said (see Grounding Rules). Label the output as simulation.

**Lane check:** marketing questions (positioning, copy, ads, offers) → `artemis:marketing-council`. Company-building, money, hiring, focus, pace, and leverage questions → here. Route by the question, and say which council convened.

## Intake

Where this skill's method mentions memory files (`project_*.md`), `business-brainstorm/portfolio.local.md`, the `~/.config/makerskills/maker-council/` archive or advisors directory, read and write Quiver instead, as set out here and in Output. Never write a local file.

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `competitiveLandscape`, `proofPoints`, `activeHypotheses`, and `learnings` when present. The council applies each member's frameworks to these facts, so a take never invents a number, customer or competitor. Stage, headcount, revenue shape and runway come from context when present, else from the person.
2. **Lists.** `list_artifacts` for custom member dossiers (type `other`, tagged `maker-advisor`), for earlier council sessions on the same question (tagged `maker-council`), and for business-brainstorm briefs (tagged `business-brainstorm`), which stand in for the portfolio file. `list_research_entries` when the question touches customers or the market.
3. **Memory.** `recall(query: <the question>, scope: "me")` and `recall(query: <the question>, scope: "workspace")` when the memory tools exist. Apply what comes back to how the session runs (bench size, length), never to what the company is.
4. **Rubric.** Look up the workspace rubric for `maker-council-session` (conventions, section 5). When there is none, offer the shipped one in `references/maker-council-session-rubric.md`.
5. **Adapters.** None. The live research pass uses `artemis:deep-research` and `artemis:watch-video`, or the session's own search tools.
6. **Questions.** "Before starting" below lists what to settle. Ask only what Quiver did not answer, in one message, and confirm in one line what context already says. In an unattended run (conventions, section 11a), never stop to ask: default to a council session, state assumptions in one line, and continue.

## Before starting

Clarify (ask only for what's missing, one message):
1. **The question** — what decision or situation is the council reviewing?
2. **Context** — stage, headcount, revenue shape, runway, what's been tried. Check Quiver context, memory and earlier briefs before asking — the user may already be on file.
3. **The stakes** — what happens if this goes well or badly?
4. **Session mode** — quick take, council session, or full council. Default: council session.

## Session modes

| Mode | Seats | When |
|------|-------|------|
| **Quick take** | 1 member | "What would Fried say about this schedule?" — a single named member |
| **Council session** (default) | 3–5 members | A real decision that benefits from conflicting lenses |
| **Full council** | All 8 | Bet-the-company decisions — long output; offer only when stakes justify it |

## The bench

Eight members, chosen so their lenses collide. Full dossiers live in `references/advisors/` — load only the seated members' files.

| Member | Lens | File |
|--------|------|------|
| **Jason Fried** | Calm company — profitability over growth, small teams, no VC | [jason-fried.md](references/advisors/jason-fried.md) |
| **Elon Musk** | First principles, delete-the-part, maniacal urgency | [elon-musk.md](references/advisors/elon-musk.md) |
| **Jeff Bezos** | Day 1 — one-way/two-way doors, customer obsession, long-term | [jeff-bezos.md](references/advisors/jeff-bezos.md) |
| **Jensen Huang** | Flat org, "the mission is the boss," strategic pain tolerance | [jensen-huang.md](references/advisors/jensen-huang.md) |
| **Bob Iger** | Big creative bets, brand stewardship, optimism as leadership | [bob-iger.md](references/advisors/bob-iger.md) |
| **Paul Graham** | Startups — do things that don't scale, default alive, make something people want | [paul-graham.md](references/advisors/paul-graham.md) |
| **Naval Ravikant** | Personal leverage — specific knowledge, productize yourself | [naval-ravikant.md](references/advisors/naval-ravikant.md) |
| **Sara Blakely** | Bootstrapped resourcefulness — sell first, own everything, embrace not-knowing | [sara-blakely.md](references/advisors/sara-blakely.md) |

## Seating the council

For a council session, seat 3–5:

1. **2–3 whose lens directly fits the question type** (table below).
2. **Always seat at least one designated dissenter** — a member whose documented position conflicts with where the question is leaning. A council that agrees is a mirror, not a board.
3. Honor explicit requests ("I want Fried and Musk on this").

| Question type | Strong fits | Natural dissenters |
|---------------|-------------|-------------------|
| Raise vs. bootstrap | Fried, Blakely, Graham | Iger (some bets need capital), Bezos (invest ahead of proof) |
| Pricing / monetization | Blakely, Naval, Fried (charge real money) | Bezos (low-margin flywheel) |
| First hires / org design | Jensen, Fried, Iger | Naval (leverage before headcount) |
| Focus / kill a project | Musk (delete it), Iger (3 priorities max), Graham (default alive?) | Bezos (seeds take seven years) |
| New product / market bet | Bezos, Jensen (zero-billion markets), Iger | Fried (stay small, do the obvious work) |
| Growth stall | Graham, Musk, Naval | Fried (does it actually need to grow?) |
| Pace / intensity / burnout | Fried, Naval | Musk, Jensen (intensity as strategy) |
| Solo leverage / productize yourself | Naval, Graham, Blakely | Iger (his documented case for the long institutional apprenticeship) |

## Session protocol

1. **Load the seated members' dossiers** from `references/advisors/`.
2. **Optional live research pass** — see below. Offer it when the question is specific enough that documented positions may not cover it, or the user wants citations.
3. **Each member's take** — 2–4 paragraphs:
   - Open with the member applying their *signature questions* to the user's case
   - Apply their frameworks to the specifics (the dossier lists them) — not generic advice with a name attached
   - State their recommendation with the conviction they'd actually have
   - Written in their voice per the dossier's voice notes, without fabricated quotes
4. **The disagreement map** — the most valuable section. Identify 2–4 genuine conflicts, name the underlying trade-off each represents (e.g., "Fried vs. Musk here is really sustainability vs. speed — which one is *this* company's binding constraint?"), and say what evidence would settle each.
5. **Chair's synthesis** — the recommendation that best fits *this* user's stage and constraints; which member's warning to keep as a tripwire; concrete next steps with skill handoffs.

## Live research pass

When the topic is specific or the user wants sources, go beyond the dossiers:

- **`artemis:deep-research`** — find what seated members have actually said or written about this topic class (books, shareholder letters, essays, interviews, podcasts).
- **`artemis:watch-video`** — pull transcripts from specific talks/interviews the research surfaces.
- **Recent takes** when the topic is fast-moving (living members' positions evolve): the session's own search tools.

Fold findings into the takes with citations ("In the 1997 shareholder letter, Bezos wrote…"). If research contradicts a dossier, trust the research and note the correction.

## Grounding rules (non-negotiable)

- **Label the session as simulation** once, at the top: *"Simulated council — each take is built from the member's published frameworks and positions, not their actual advice."*
- **No fabricated quotes.** Direct quotation only for lines verifiable in the dossier or research pass, with the source named. Otherwise paraphrase: "Graham's position in *Do Things That Don't Scale* is…"
- **No invented endorsements or condemnations.** A member can be simulated *applying their framework* to the user's situation; never state or imply the real person has an opinion about the user's specific company.
- **Living members get extra care.** All eight are alive; positions evolve — prefer the research pass for anything time-sensitive, and never simulate them commenting on named competitors, people, or controversies.
- **Disagree in substance, not caricature.** Each take must be the strongest version of that member's view applied to this case — no strawmen for the synthesis to knock down.
- **If the dossier and the question don't overlap** (e.g., asking Blakely about GPU supply chains), say so in the take and reason by explicit analogy.

## Output format

```
> Simulated council — each take is built from the member's published
> frameworks and positions, not their actual advice.

## The question before the council
[1–2 sentence restatement + what's at stake]

## Seated: [A], [B], [C] ([mode])
[One line on why this bench, including who's the dissenter]

---

### [Member A] — [their lens, 3–5 words]
[2–4 paragraph take]
**Bottom line:** [one sentence]

…

---

## Where the council disagrees
1. **[Conflict]** — [A] says X because [framework]; [B] says Y because
   [framework]. The real trade-off: [tension]. What would settle it:
   [evidence/test].

## Chair's synthesis
[Recommendation fitted to this user's stage and constraints]
- **Do:** [2–4 concrete next steps]
- **Tripwire:** [which member's warning to monitor, and the signal]
- **Next:** [skill handoffs — usually artemis:decide to formalize the call]
```

## Adding a custom member

Users can extend the bench ("add my own advisor"). Create a dossier following [references/advisor-template.md](references/advisor-template.md) and save it as a Quiver artifact (see Output), never as a local file. Two grounding standards:

- **Public figures**: every framework and position must trace to something published — research before writing, cite sources.
- **Private advisors** (your old boss, an investor, a mentor): the *user* supplies the positions — interview them to fill the template. Never invent views for a real private person.

When convening, check `list_artifacts` for dossiers tagged `maker-advisor` and treat any there as bench members.

## Anti-patterns

- **The agreeing council** — five takes that bless the existing plan. Re-seat with a real dissenter.
- **Name-flavored generic advice** — a take that survives with the name swapped isn't a take.
- **Quote soup** — stitching famous one-liners together instead of applying the method behind them.
- **Council for execution** — the council sets direction; `artemis:decide` formalizes the call; execution skills do the work.
- **Eight members on a small question** — match bench size to stakes.

## Output

- **Deliverable.** Follows `references/maker-council-session-template.md`: the simulation notice, the question with its facts, the seated bench with the reason for the dissenter, one take per member, the disagreement map and the chair's synthesis. Match the specificity of `references/example-tallow-labs.md`, not its bench, lengths or numbers. A quick take uses the title block, the notice, the seated line and one take, and leaves out the map and the synthesis.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Maker council: <question> <YYYY-MM-DD>", skill_used: "artemis:maker-council", tags: ["artemis", "maker-council", "<mode>"])`, with a header line naming the seated members and the mode. A same-day rerun on the same question is `update_artifact`. A custom member is its own artifact: `save_artifact(type: "other", title: "Maker advisor: <name>", content: <dossier following references/advisor-template.md>, skill_used: "artemis:maker-council", tags: ["artemis", "maker-advisor", "<kebab-name>"])`, filled from published sources or the positions the person supplies, never invented.
- **Score.** Against the `maker-council-session` rubric, routed by conventions section 6. A fabricated quote, or an invented opinion about the person's own company, is an automatic low. A quick take is scored on the dimensions that apply and the others are marked not applicable.
- **Ends with.** In a council session or full council, one `pick_one` decision: "Which direction should <company> take on <the question>?", `options` being the two to four directions the disagreement map separates, `recommend` being the chair's direction, with the score, the biggest reason and the evidence link (the research entry or metric the chair relied on). The chosen option names its handoff skill, usually `decide`. A quick take ends with no decision.

## Related

- `artemis:decide`: the chair's synthesis usually ends in a fork; decide formalizes and logs the call.
- `artemis:deep-research` and `artemis:watch-video`: the live research pass.
- `artemis:business-brainstorm`: when the question is "should this business exist", run that first and bring the brief to the council.
- `artemis:unstuck`: when the council agrees the goal is right but the path is blocked.
- `artemis:marketing-council`: the sibling bench for marketing questions.
- `artemis:company-cfo`: when the question needs the cash and runway numbers first.
