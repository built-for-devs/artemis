---
name: unstuck
description: "When a solution seems impossible and the path forward is blocked: the antidote to a roadblock. Classifies what kind of \"no\" was actually hit, then runs targeted lateral-thinking techniques (assumption autopsy, inversion, first principles, constraint toggling, analogical transfer and more from a 10-technique inventory) until the wall cracks or is proven load-bearing. Generates at least 10 angles before evaluating any. Agents use it on themselves mid-task: when an API doesn't support what is needed, an approach has failed twice, or a \"that's not possible\" sentence is forming, run the fast path before reporting a dead end. Also use when they say \"I'm stuck\", \"this seems impossible\", \"we hit a wall\", \"there's no way to\", \"they said no\", \"dead end\", \"out of options\", \"I've tried everything\", \"work around this\", or the casual \"ok this is blocked, now what\". For picking one of several viable angles, see decide."
metadata:
  version: "0.1.0"
  artemis-inputs: "the goal, the wall, attempts, the source of the no, stakes and deadline"
  artemis-reads: "positioning, hypotheses, learnings"
  artemis-pulls: "artifacts, research"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "wall-breakdown"
  artemis-public: "false"
  artemis-decision: "pick_one"
  artemis-source: "coreyhaines31/makerskills skills/unstuck @1868b81"
  artemis-license: "MIT"
---

# Unstuck: the roadblock antidote

> Vendored from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) (`skills/unstuck`, MIT, Corey Haines). Intake and output rewritten for Quiver; method kept as published.

Load `artemis:conventions` first.

Turns "impossible" into angles. Classifies the wall, runs the right lateral-thinking techniques against it, and doesn't stop at the first mediocre workaround. Output is either a set of viable angles with next actions — or an honest "this wall is load-bearing, reroute the goal."

**Two modes:**
- **User-invoked** — someone is stuck and asks. Full 7-step workflow below.
- **Agent fast path** — YOU (the agent) hit the wall mid-task. See [Agent fast path](#agent-fast-path) — run it before telling the user something can't be done.

## Intake

Where the method below says to archive to `~/.config/makerskills/unstuck/archive/` or append to `INDEX.md`, use Quiver instead, as set out here and in Output. Never write a local file.

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, `activeHypotheses`, and `learnings` when present. The assumption autopsy (Step 3) checks beliefs against these; a belief that context already confirms is a verified fact.
2. **Lists.** `list_artifacts` for earlier wall breakdowns (type `other`, tagged `unstuck`): a recurring wall is usually one unexamined assumption upstream, and an earlier breakdown of the same wall is a revisit, not a fresh session. `list_research_entries` only when an angle needs evidence.
3. **Memory.** `recall(query: <the wall>, scope: "me")` and `recall(query: <the wall>, scope: "workspace")` when the memory tools exist. Apply what comes back to how the session runs (pace, depth), never to what the product is.
4. **Rubric.** Look up the workspace rubric for `wall-breakdown` (conventions, section 5). When there is none, offer the shipped one in `references/wall-breakdown-rubric.md`.
5. **Adapters.** None. "Needs research" angles route to `artemis:deep-research` or `artemis:signal-mining`.
6. **Questions.** Step 1 below lists what to capture, in one message. Ask only what the person's message and Quiver did not answer. In an unattended run (conventions, section 11a), never stop to ask: record each missing field as an assumption and continue.

## The mental model: walls have types, and the type picks the crowbar

"Impossible" is a claim, not a fact. It almost always decompiles into something weaker: *expensive*, *against the rules*, *nobody's done it*, *I don't know how*. Only *actually impossible* (physics, math, arithmetic) ends the session — and it ends it honestly.

| Wall type | What "impossible" actually means | Lead techniques (see `references/techniques.md`) |
|---|---|---|
| **Assumption** | An inherited belief nobody re-verified | T1 assumption autopsy, T3 first principles |
| **Framing** | The goal is stated in a way that excludes the answer | T4 altitude shift, T2 inversion, T5 work backwards |
| **Gatekeeper** | A person/org said no | T10 interrogate the no, T6 analogical transfer |
| **Tool/tech** | "X doesn't support Y" | T9 SCAMPER (substitute the primitive), T6 analogical transfer |
| **Resource** | Not enough time/money/people | T7 constraint toggling, T8 provocation |
| **Physics/math** | Actually impossible (rare) | Honest exit — reroute the goal, the wall is load-bearing |

## Step 1 — Capture the wall

Get from the user (one structured message, don't round-trip):

- **The goal** — what are you ultimately trying to do? (Not the blocked step — the job it serves.)
- **The wall** — what exactly blocks it?
- **Attempts** — what have you already tried?
- **The source of the no** — who or what said no? Physics? A vendor's docs? A person? An error message? Your own assumption?
- **Stakes + deadline** — how much does breaking this wall matter, by when?

If the user says "I've tried everything," ask for the list. "Everything" is usually 2–3 things.

## Step 2 — Classify the wall

Use the taxonomy above. State the classification and why. Two rules:

1. **Decompile the word "impossible."** Restate the wall without it: "expensive," "undocumented," "they refused," "I don't know how." The restatement usually names the wall type.
2. **Restate the problem at two altitudes** before proceeding — one level more abstract (*what job is this serving?*) and one level more concrete (*what literally fails, at which exact step?*). Many walls dissolve at a different altitude; if one does, say so and skip to Step 6.

## Step 3 — Assumption autopsy (always runs)

Run T1 from `references/techniques.md` regardless of wall type: enumerate every assumption embedded in the problem statement, mark each **verified fact** vs **inherited belief**, and attack the beliefs. Most walls die here — the ones that don't are at least correctly framed for Step 4.

## Step 4 — Run the triaged techniques

Pick 2–3 more techniques by wall type (lead techniques in the table; full triage guidance in `references/techniques.md`). For each, generate 2–3 angles.

**Rules of generation:**
- **Quantity gate: minimum 10 angles total before evaluating any.** The first workaround is usually mediocre. No judging, no feasibility talk, no "but" during generation.
- Angles must be **different in kind**, not variations — three flavors of "ask again nicer" is one angle.
- Wild angles are welcome at this stage; they get filtered in Step 5, and they often seed the viable ones.

## Step 5 — Triage the angles

Sort every angle into:

- **Try now** — feasible with what's in hand; has a concrete first action
- **Needs research** — viable if an unknown checks out → route to `artemis:deep-research`
- **Wild but worth 30 min** — low odds, trivial cost, asymmetric payoff
- **Dead** — violates a real constraint (say which)

## Step 6 — Commit

- Pick **1–3 angles** with a concrete next action each.
- If 2+ viable angles are mutually exclusive → hand the fork to `artemis:decide`.
- If NOTHING survived triage and the wall is physics/math class: say so plainly. **"The wall is load-bearing — reroute the goal" is a legitimate, successful output.** Recommend what the rerouted goal looks like.

## Step 7 — Archive

In Artemis the archive is Quiver (see Output): the wall breakdown is an artifact following `references/wall-breakdown-template.md`, and each committed next action is a task. Over time the saved breakdowns become a pattern library: search them with `list_artifacts` (tag `unstuck`) to learn which techniques actually crack *your* walls, and which wall types recur (a recurring wall is usually one unexamined assumption upstream).

## Agent fast path

For when YOU (the agent) hit the wall mid-task. Trigger condition: an API/tool doesn't support what's needed, an approach has failed twice, or you notice a "that's not possible," "unfortunately," or "the only option is" sentence forming in your response.

**Before reporting a dead end to the user, run inline (no interactive capture — you already have the wall in context):**

1. **Classify** the wall (taxonomy above) — one line.
2. **Autopsy** — list the 3–5 assumptions in your framing; mark inherited beliefs. ("The cursor must be a text character." "This must happen client-side." "The API is the only way in.")
3. **Run 2 techniques** matched to the wall type — generate 5+ angles minimum for inline recoveries. **If you end up reporting a dead end to the user, the full 10-angle gate applies first** — a dead-end report is exactly the moment the gate exists for.
4. **Then either:**
   - a viable angle exists → **proceed with it** (tell the user the wall you hit and the angle you took), or
   - nothing viable → report the dead end **with the angle inventory attached**: what you tried, what you considered, why each died. Never a naked "that's not supported."
5. **Archive** the run (Output, with `Invoked by: agent`) when the wall was nontrivial — skip archiving for sub-minute walls.

The success metric: the user stops seeing dead-end reports without tried-angles receipts.

## Guardrails

- **A no from consent, law, or ethics is a real no.** This skill routes around technical and imagination walls — not people's boundaries. If the wall is "they said no and meant it," the move is interrogating whether there's a *different door they'd happily open* (T10), never pushing on the closed one.
- **Time-box: 20–40 minutes.** This is a crowbar, not a philosophy seminar. If the sprint ends without a crack, archive what was tried and either schedule a revisit or reroute.
- **Honest exit beats toxic positivity.** Declaring a wall load-bearing after a real attempt is a win — it converts an ambient frustration into a clear reroute.

## Notes on quality

- **The restatement is half the work.** Most "impossible" problems are impossible *as stated*. Two-altitude restatement (Step 2) before any technique — always.
- **Don't let the quantity gate become theater.** 10 angles that are secretly 3 angles in costumes fail the gate. Different in kind.
- **Attempts list beats attempts vibe.** "I've tried everything" → get the actual list. The gap between "everything" and the list is where the answer usually lives.
- **Archive even the failures.** A wall that didn't crack today, with its angle inventory, is a 5-minute revisit when the landscape changes — instead of a from-scratch session.

## Output

- **Deliverable.** Follows `references/wall-breakdown-template.md`: title block, the wall as stated and decompiled, assumptions attacked, techniques run, every angle with its triage bucket, what was committed. Match the specificity of `references/example-pinecrest-api.md`, not its wall, techniques or angle count.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Wall: <one line> <YYYY-MM-DD>", skill_used: "artemis:unstuck", tags: ["artemis", "unstuck", "<wall type>"])`. A same-day rerun on the same wall is `update_artifact`. Each committed angle's next action is `create_task(title: <imperative next action>, description: "<angle> <artifact url>", priority: <from the stakes>, due_date: <from the deadline>)`. An assumption the autopsy broke that context states as fact is a `propose_context_update` with the evidence, never a memory. The agent fast path saves an artifact only when the wall was nontrivial.
- **Score.** Against the `wall-breakdown` rubric, routed by conventions section 6. Fewer than ten angles in a user-invoked session, or a dead-end report with no angle inventory, is an automatic low.
- **Ends with.** One `pick_one` decision: "Which angle do we take on <the wall>?", `options` being the one to three committed angles (plus `reroute` when the wall was judged load-bearing), `recommend` being the angle with the best ratio of odds to cost, with the score, the biggest reason and the evidence link (the research entry or doc that verified the deciding assumption, else the artifact). When two or more committed angles are mutually exclusive and the stakes are high, the decision's `action` names `decide` so a yes formalizes the fork there. The agent fast path that proceeds with a viable angle raises no decision; it says in one line which wall it hit and which angle it took.

## Related

- `artemis:decide`: downstream, when two or more viable angles are mutually exclusive. Upstream, decide's Q19 can route here when the missing thing is an option, not information.
- `artemis:deep-research`: "needs research" angles route there; the brief re-enters Step 5.
- `artemis:business-brainstorm`: its "angle to steal" move on Kill verdicts is this skill applied to business ideas.
- `artemis:pm`: a committed angle becomes a board task.
- `artemis:maker-council`: when the goal itself is in question, not the path.
