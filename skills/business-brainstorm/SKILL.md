---
name: business-brainstorm
description: "When the person wants to pressure-test a potential new business, product, or side project against the serial-founder filter: should this business exist, and can they win it. Not marketing ideas for an existing product (see marketing-ideas). Runs the idea through nine dimensions (problem, audience, wedge, monetization, moat, portfolio fit, distribution, energy fit, opportunity cost), checks the .com with domain, optionally runs deep-research for market validation, and ends with a viability brief: build, sleep on it, pass, or steal an angle. Also use when they say 'new business idea', 'should I build X', 'pressure test this idea', 'validate this idea', 'is X a good business', 'what about a [type] for [audience]', or the casual 'thinking about spinning up a thing, gut check me'. For multi-source market research on its own, see deep-research. For naming alone, see domain."
metadata:
  version: "0.2.0"
  artemis-inputs: "idea, why now, starting context (optional)"
  artemis-reads: "positioning, audience, competitors, proof, hypotheses, learnings"
  artemis-pulls: "research, competitors, artifacts, campaigns"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "treg (optional), browser (optional)"
  artemis-output-type: "viability-brief"
  artemis-public: "false"
  artemis-decision: "pick_one"
  artemis-source: "coreyhaines31/makerskills skills/business-brainstorm @1868b81"
  artemis-license: "MIT"
---

# /business-brainstorm — Pressure-test a business idea

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/business-brainstorm`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published.

Load `artemis:conventions` first.

Takes a vague idea, runs it through the user's filter, and outputs a structured viability brief. Composes with `deep-research` (for market) and `/domain` (for naming).

## Intake

Where this skill's method mentions `portfolio.local.md`, memory `project_*.md` files, or the archive under `~/.config/makerskills/business-brainstorm/archive/`, read Quiver instead. Never read or write a local file.

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entries (`audiences`, else `icpDefinition`), `competitiveLandscape`, `proofPoints`, `activeHypotheses`, and `learnings` when present. The workspace's current product and audiences are the portfolio the "portfolio fit", "distribution" and "opportunity cost" dimensions score against, in place of `portfolio.local.md`.
2. **Lists.** `list_campaigns` for in-flight work (the "don't pitch an idea that already exists" check), `list_competitors`, `list_research_entries` for evidence on the problem and audience, and `list_artifacts` for earlier briefs (type `other`, tagged `business-brainstorm`) and research briefs (tagged `deep-research`) on the same idea. An earlier brief on the same idea is read first and the new one says what changed since.
3. **Memory.** `recall(query: "business brainstorm", scope: "me")` when the memory tools exist. Apply what comes back to how the brief is run (length, energy-fit preferences the person has stated), never to facts about the market.
4. **Rubric.** Look up the workspace rubric for `viability-brief` (conventions, section 5). When there is none, offer the shipped one in `references/viability-brief-rubric.md`.
5. **Adapters.** `treg` (optional) prices taken domains and adds SERP and keyword data to the research step; `browser` (optional) reads competitor pricing pages. Without them, the brief says which checks were skipped.
6. **Questions.** Ask only what Quiver did not answer, per Step 1 below: the idea in one or two sentences, why now, any starting context. Confirm in one line what context already says about the audience or portfolio overlap rather than asking again.

## Step 1 — Capture the idea

Get from the user:
- The idea in 1–2 sentences (the *what*)
- The reason it's on their mind (the *why now*)
- Any starting context (a chat where this came up, a tweet that inspired it, a problem they've hit)

If they point at a past chat / doc, load it first. Memory has `project_*.md` files for in-flight projects — check there before assuming the idea is brand-new.

If the idea is too vague to score, ask 1–2 clarifying questions and stop. Don't pad the brief with assumptions.

## Step 2 — Load the framework + personal overlay

Read `references/framework.md` — the user's filter. Apply each dimension in order.

Also try to load `${MAKERSKILLS_CONFIG:-$HOME/.config/makerskills}/business-brainstorm/portfolio.local.md` if it exists — this is where the user lists their real in-flight businesses, properties, audiences, and partners. When present, use it for the "portfolio fit," "distribution," and "opportunity cost" dimensions instead of asking the user to name each one.

## Step 3 — Score each dimension

For each of the 9 dimensions in `framework.md`, give a 1-line take + a verdict (✅ strong / 🟡 OK / ❌ weak / ❓ unknown — needs research).

Don't BS the unknowns. Mark them ❓ and route to deep-research in Step 4.

## Step 4 — Trigger research where needed (optional)

If 2+ dimensions are ❓ unknown, offer the user: *"Want me to run `/deep-research` on [topic] before scoring?"*

Useful research targets:
- Market size / who pays signal → `/last30days <space>` + `WebSearch`
- Competitive landscape → search for "alternatives to X", "X vs Y" pages
- ICP signal → forums / Reddit / X where the audience hangs out
- Pricing benchmarks → look at competitor pricing pages

If the user says yes, run `Skill({skill: "deep-research", args: "<topic>"})` and incorporate the brief.

## Step 5 — Check the .com

Always run `/domain` on the working name(s). A perfect idea with a $50k domain is a worse idea than a B+ idea with a free .com.

If naming is wide open, brainstorm 5–10 candidate names through `/domain` and report which are available.

## Step 6 — Output the brief

Use this template:

```markdown
# Business brainstorm: <name or idea slug>

**Date:** <YYYY-MM-DD>
**Idea:** <1–2 sentences>
**Why now:** <1 sentence>

## Verdict
**Build** / **Sleep on it** / **Pass** / **Steal an angle for [existing property]**

<2–3 sentence rationale>

## Score

| Dimension | Take | Verdict |
|---|---|---|
| 1. Problem | … | ✅ |
| 2. Audience | … | 🟡 |
| 3. Wedge | … | ❓ |
| 4. Monetization | … | ✅ |
| 5. Moat | … | ❌ |
| 6. Portfolio fit | … | ✅ |
| 7. Distribution | … | ✅ |
| 8. Energy fit | … | 🟡 |
| 9. Opportunity cost | … | ❌ |

## Domain
- <name>.com — available / taken / aftermarket $<price>
- (other candidates if relevant)

## Research applied
- <link to deep-research brief in ~/.config/makerskills/deep-research/archive/, if run>

## Open questions
- <what would change the verdict>

## If you build it (sketch)
- **First 100 customers:** <how>
- **Wedge offer:** <what>
- **Price:** <range>
- **MVP scope:** <1–3 features>

## If you don't build it
- **Angle to steal for existing properties:**
  - Property A: …
  - Property B: …
  - Property C: …
  - (etc., only where relevant)
```

## Output

- **Deliverable.** Follows `references/viability-brief-template.md`, which is the brief from Step 6 with each section specified. Match the specificity of `references/example-tidewell.md`, not its verdict, prices or dimensions' scores.
- **Becomes.** One artifact in place of the archive file and `INDEX.md`: `save_artifact(type: "other", title: "Business brainstorm: <idea slug> <YYYY-MM-DD>", skill_used: "artemis:business-brainstorm", tags: ["artemis", "business-brainstorm", "<verdict: build | sleep-on-it | pass | steal-an-angle>"])`. The verdict tag is what makes past briefs searchable with `list_artifacts`. A same-day rerun on the same idea is `update_artifact`. Every brief is saved, kills included.
- **Follow-ups.** "Sleep on it" creates one task: `create_task(title: "Revisit business idea: <idea>", due_date: <30 days out>, priority: "low", description: <the open questions and the artifact URL>)`. "Steal an angle" creates one task per angle for the property it improves. No repo, landing page or Notion push happens from this skill.
- **Score.** Against the `viability-brief` rubric, routed by conventions section 6. A dimension scored without evidence or marked strong where the evidence says unknown is an automatic low.
- **Ends with.** One `pick_one` decision: "What should we do with <idea>?", `options` `build`, `sleep-on-it`, `pass` and, when the brief names one, `steal-an-angle`, `recommend` being the brief's verdict, with the score, the biggest reason and the evidence link (the research entry or deep-research artifact the verdict leans on). A `build` answer names the next skill (`artemis:domain` to buy the name, `artemis:positioning-memo`, `artemis:launch`).

## Notes on quality

- **Nine dimensions, not one hero metric.** Ideas fail because one dimension quietly rots even when the rest score high. Force each dimension to be scored — no "we'll figure that out later" cop-outs.
- **Verdict discipline: Ship / Sleep on it / Kill.** Not "maybe." Ambiguity in the verdict compounds into ambiguity in the commit; the brief exists to prevent that.
- **Portfolio-context check is non-negotiable.** Before writing, grep memory + wiki for existing property overlap. If the new idea is 80% one of your existing properties, propose extending the existing property instead of forking a new one — 4x cheaper to compound.
- **Archive every brief, even Kills.** Killed ideas resurface — the brief with rationale prevents re-litigating. The archive dir + INDEX.md makes revisit trivial.
- **"Angle to steal" section forces value from Kills.** Even ideas you won't build often have an angle that improves an existing property. Don't skip this section — it's the highest-leverage output of a Kill verdict.
- **30-day revisit for "Sleep on it."** Set the calendar reminder. Sleep-on-it ideas that never get revisited become dead weight in the archive; ideas that get revisited resurface with better context.

## Related

- `artemis:deep-research`: market validation when two or more dimensions are unknown.
- `artemis:domain`: .com availability, aftermarket prices and the naming brainstorm.
- `artemis:decide`: when the verdict is close and the person wants the full decision workflow.
- `artemis:maker-council`: several founder perspectives on the same idea.
- `artemis:marketing-ideas`: marketing for a product that already exists.
- `artemis:signal-mining`: public signals on whether the audience has the problem.
