---
name: journey-audit
description: "When the person wants the product walked end to end as a new developer: the seven stages from Discovery to Advocacy, each timed, every friction point logged with evidence, and a ranked list of fixes. Also use when they say 'audit the developer journey', 'sign up like a new user and tell me where it breaks', 'how long does a new dev take to get value', 'where do people get stuck', or casually 'try our product like a stranger and tell me what sucks'. For scoring the docs alone, see docs-audit. For one friction note, see dx-notes."
metadata:
  artemis-inputs: "audience, product URL, first goal, test account"
  artemis-reads: "positioning, audience, proof, learnings"
  artemis-pulls: "research, tasks"
  artemis-writes: "artifact, research, task, context-proposal, decision"
  artemis-adapters: "browser"
  artemis-output-type: "journey-audit"
  artemis-public: "false"
  artemis-decision: "per-item yes_no"
---

# Journey audit

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`) with its `customerLanguage`, `proofPoints`, and `learnings` when present. The proof points that state a speed or an ease ("first job in five minutes") are the claims this audit measures.
2. **Lists.** `list_research_entries(product_signal: true, limit: 200)` (paged as conventions section 13 says: repeat with `limit` doubled while a call returns exactly `limit` rows), keeping the feedback records (entries whose `productNote` starts with `feedback;`, the line defined in `feedback-capture`, `references/method.md`), kept to the audience by `contactSegment`, to see friction already known. `list_tasks` for open tasks, so a fix already queued is cited rather than raised again.
3. **Memory.** `recall(query: "developer journey audit", scope: "me")` and `recall(query: "developer journey audit", scope: "workspace")` when the memory tools exist.
4. **Rubric.** Look up the workspace rubric for `journey-audit` (conventions, section 5). When there is none, offer the shipped one in `references/journey-audit-rubric.md`.
5. **Adapter.** The walk needs the workspace's `browser` adapter. When it is missing, stop here and say: "This step needs browser (Browserbase or Playwright local). Connect one and run again." Say the audience, the first job and the start URL you would use in one line each, from context, and raise no decision: a missing connection is not a question.
6. **Questions.** In a session, where a person answers, ask for the start URL when it is not the public site and for a test account or sandbox credentials when signup needs an inbox the walker cannot read, and confirm in one line what context says about the audience and first job. In an unattended run, take the start URL from context (the product's own domain wherever context holds it) and never ask for it, and raise at most one `answer` decision, only for a test account or sandbox credentials the walk needs; every other unknown is an assumption line. Take the audience and the first job from context and say them in one line in the final message. The start URL is the public site unless the person gave another. Never sign up with a real person's email address. When the person gave a test email and no password, make up a throwaway password for it, submit the signup form and go on; a missing password never stops the walk.

## Method

Load `references/method.md` for the stage table, the severity scale and the ranking rule.

1. **Write the walker brief.** Three lines at the top of your notes: who the developer is (stack, experience), the first job they want done, and what they cannot know. The walker uses only what a stranger can reach from the start point: public pages, the product, public docs, public search. No internal docs, no team chat, no asking anyone.
2. **Fix the clock events before walking.** Each stage has a start event and a stop event in `references/method.md`. Use those. Do not redefine a stop event after seeing how the walk went, because a moved goalpost makes two audits incomparable.
3. **Walk the seven stages in order**: Discovery, First Impression, Onboarding Setup, First Value, Adoption, Expansion, Advocacy. Record each stage's time in mm:ss when the adapter gives timestamps. When the adapter's calls carry no timestamps, record the step count and any wait you saw ("2 minutes waiting for the email") and write "not timed" as the time. Use `wait` only for a delay the page itself shows. Walk every stage, Adoption, Expansion and Advocacy included: each gets at least one call to reach it and one `read` of what it shows. A browser cannot run an install or a script: count reading the code as the step, use any run control the page or product offers, then read the product's log or dashboard for the result. Code the browser cannot run is a line in "Not walked", never a reason to stop the stage. Waiting counts: a verification email that takes two minutes is two minutes of Onboarding Setup.
4. **Log friction as it happens.** Log an entry when the walker meets an error message, needs information the page did not give, backtracks, waits over 60 seconds with no progress shown, faces a choice with no guidance, finds the docs and the product disagreeing, or follows a link to a dead end. Each entry has the URL, the verbatim text on screen copied from the page read, evidence, and a severity from the scale. Write the What happened cell as the quote first, in quotation marks and copied character for character, then what went wrong. When the friction is something missing (no audience named, no retry setting, no link), quote the text that is there instead, such as the nearest heading or button, then add `missing: <expected element>`: `"Docs: Quickstart, API": missing: error reference`. When the friction shows no text at all (a silent hang, a blank page, a wait with no progress shown), write `no on-screen text: <what was seen>` instead of a quote, and the Evidence cell must hold a screenshot reference or the timing that shows it. Write the Evidence cell as the page's full URL and the call that showed it in every row, the search results page included, plus the screenshot reference when one was taken: `https://example.com/docs (read; screenshot shot-04)`, never `read` alone. Drop an observation you can neither quote nor show with a screenshot or timing.
5. **Apply the stuck rule.** After three attempts or ten minutes on one step, log a Blocker whose evidence is the verbatim error text copied from the page where the step failed (reproduce the failure on the page the person described and copy what it shows). Use a workaround only if a public page documents it. When there is none, mark the stage `stopped`, say why, and continue the next stage from a seeded state, labelled `seeded` in the stage table. Any test account, login or key the person supplied is a seeded state: with one, walk all the stages that are left from its dashboard, the docs, pricing and community pages, and mark none of them `not walked`. Only with no account or key supplied, the stuck stage is marked exactly `stopped` (never `blocked`) with its time or step count, and every later stage is its own row marked `not walked` that still states its start and stop events from `references/method.md`. A seeded stage's time is reported but not added to the total.
6. **Stop at the edge of anything irreversible.** Never enter payment details, upgrade a plan, post publicly, invite a real person or send a message to anyone. Expansion stops at the checkout page; Advocacy stops at the share or post control. The stage still counts as walked; list only the control you stopped at in "Not walked" with what would unlock it.
7. **Compare the walk to the claims.** For each `proofPoints` or positioning claim about speed or ease, state the measured number from the same start and stop events. With no clock, the Measured cell reads `not timed: <n> steps, <n> waits` with the steps counted between those two events, never "not timed" alone, and Match reads `not measurable`. A mismatch is a finding and a candidate context proposal (step 10).
8. **Cluster and rank.** Group entries that share a cause. Rank: Blockers first; within a severity, the earliest stage first, because everything after an early blocker is lost; then by time cost. Keep at most five top fixes. Entries outside the five stay in the friction log.
9. **Draft each fix.** What to change, on which page or screen, who owns it (docs, product, marketing site, API), effort (S under a day, M under a week, L longer), and which measured time it removes (when the walk had no clock, the steps and waits it removes, counted from the walk). A fix without an owner or a time or step saving is not a fix.
10. **Write to Quiver.** One research entry for the audit: `save_research_entry(title: "Journey audit: <product> <YYYY-MM-DD>", source_type: "other", raw_notes: <themes by stage, verbatim error messages as quotes>, contact_segment: <audience slug>)`. Research entries have no tags; the title prefix finds it. When a measured time contradicts a proof point, call `get_context` again and `propose_context_update` for `proofPoints` with the complete proposed value and the measured evidence as the rationale.
11. **Score and draft.** Fill `references/journey-audit-template.md`, then score against the rubric.
12. **Before you save.** Check each line, and fix the missing one: name the browser call that reached each of the seven stages, and when a stage has none and the stuck rule did not end the walk, go back and walk it now; all seven stages have an entry, with its status written exactly as `walked`, `stopped`, `seeded` or `not walked`, and its start event, its stop event and its time or step count all in its heading, in the template's form, a stage that was not walked included (reread the seven headings; Adoption, Expansion and Advocacy are the ones that lose their events); every friction row starts its What happened cell with a verbatim quote in quotation marks (for something missing, the text that is there plus `missing: <expected element>`; for a screen with no text, `no on-screen text: <what was seen>` with a screenshot or timing in its Evidence cell), has a full URL and the call in its Evidence cell, and has a severity (fix or drop each row that does not); each speed or ease proof point is compared with the measured time, or the step count and waits; at most five fixes, each with owner, effort and time removed, and one `yes_no` decision per fix; nothing was typed into a payment form or posted.

## Output

- **Deliverable.** Follows `references/journey-audit-template.md`, every section in order and within its word range. Match the specificity of `references/example-tarnbridge-queue.md`, not its lengths, product or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Journey audit: <product> <YYYY-MM-DD>", skill_used: "artemis:journey-audit", tags: ["artemis", "journey-audit", "<audience slug>"])`, plus one research entry from step 10. A same-day rerun for the same audience updates the saved artifact.
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** Up to five `yes_no` decisions, one per top fix: "Create a task to <the fix> (<stage>, <severity>)?", with the score, the measured time the fix removes, and the evidence URL where the friction happened. Recommend yes for every Blocker and for any fix that removes more than two minutes from First Value.

### The closing block

End the run with the artifact link, a coverage line, the score and the Decisions block, as in conventions section 12. For this skill:

```text
Coverage: walked 7 stages in 22 steps with the browser adapter; read 4 feedback research entries and 3 open tasks; not walked: Expansion checkout, Advocacy share control.
Score: 33/40

## Decisions
- D1 | yes_no | journey-audit | Create a task to change the quickstart import to `TarnbridgeQueue`? | recommend: yes | reason: Blocker at First Value, 04:40 of the 17:52 measured | score: 33/40 | evidence: https://tarnbridgequeue.example/docs/quickstart | artifact: jrn-0142
```

### Carrying out a yes

This mode runs only on a decision answered yes. Call `create_task` with the fix as an imperative title, the friction entries and the artifact link in the description, and the due date from the answer's note when it has one. Then `complete_decision(id, result_url)` with the task's URL, or `complete_decision(id, error)` when the task could not be created.

## Pitfalls

- Walking with knowledge the stranger lacks. If the walker knew which button to press because the team named it, the entry is lost.
- Timing only the stages that went well. A stopped stage is reported with its time to the stop.
- Reporting a cause as fact. The cause column holds a hypothesis; the evidence column holds what was seen.
- Folding Adoption, Expansion and Advocacy into a single "after setup" paragraph. Each gets its own stage entry, even when the entry is "walked 4 steps, no friction".
- Using the production account of a real customer or a real person's inbox.
- Judging the product against competitors. That is `competitor-teardown`.

## Related

- `artemis:docs-audit`: when the question is the docs alone, scored by stage.
- `artemis:dx-notes`: when one friction point needs a ticket and no full walk.
- `artemis:onboarding-cro`: when the first-run flow needs conversion changes drafted.
- `artemis:signup-cro`: when the signup flow is the stage that needs work.
- `artemis:journey-metrics`: when stage conversion and time in stage need measuring from analytics rather than a walk.
