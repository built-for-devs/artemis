---
name: marketing-audit
description: "When the person wants one scored audit of the whole marketing surface: website, SEO, AI visibility, AI readiness, social and paid, each channel scored 0 to 100 (AI readiness as N of M) with the checks and evidence behind the number, and the top fixes as decisions. Any one channel can be re-run alone and re-scored. Also use when they say 'audit our marketing', 'score our channels', 'where are we weakest', 'marketing health check', 're-score SEO', or the casual 'how bad is our marketing right now'. For SEO alone in depth, see seo-audit. For the AEO checks alone, see agent-readiness."
metadata:
  artemis-inputs: "site, channel (optional: website, seo, ai-visibility, ai-readiness, social, paid), audience"
  artemis-reads: "positioning, audience, messaging, competitors, voice, proof, aiVisibility"
  artemis-pulls: "competitors, visibility-history, aeo-history, metrics, artifacts, tasks"
  artemis-writes: "artifact, metrics, task, decision"
  artemis-adapters: "analytics, search-console, ai-visibility, social, browser, treg (optional), magister (optional)"
  artemis-output-type: "marketing-audit"
  artemis-public: "false"
  artemis-decision: "per-item yes_no"
---

# Marketing audit

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry, `messagingPillars`, `keyDifferentiators`, `competitiveLandscape`, `brandVoice`, `wordsToAvoid`, `proofPoints`, and `aiVisibility` (its `brand_terms` split branded from non-branded search queries).
2. **Site and accounts.** Call `get_integrations` with no category before `get_aeo_history` and before any page is opened, even when the request names the site. The site is the domain in the request, else the search console entry's `fields.property` (`sc-domain:example.com` means `https://example.com`). The brand accounts are the social entry's `fields`, one per network, as written there. Never build either from the company name or infer an account from a follower metric. When either is missing, the line says "none found in Quiver" for it. Then write this line and keep it: "Auditing <site> (from <the request or the search console property in Quiver>) and the brand accounts <network: account, network: account> (from the social integration in Quiver)." It is the first line of the final message and sits under the artifact's title line, in a full audit.
3. **Lists.** `list_competitors`. `get_visibility_history` for each set and `get_aeo_history(site)` for the AI channels; when the request names one channel, skip both unless it is that channel. `get_metrics(since: <56 days back>)` for the numbers `daily-review` already recorded. `list_artifacts` filtered to the tag `marketing-audit` for the last audit to compare against. `list_tasks` so a top fix that already has an open task is not raised again.
4. **Memory.** `recall(query: "marketing audit", scope: "me")` and `recall(query: "marketing audit", scope: "workspace")` when the memory tools exist. Apply working preferences (owners per channel, channels the team does not run), never facts about the market.
5. **Rubric.** Look up the workspace rubric for `marketing-audit` (conventions, section 5). When there is none, offer the shipped one in `references/marketing-audit-rubric.md`.
6. **Scope.** All six channels, unless `channel` names one. Paid is audited only when analytics shows paid traffic or a public ad library shows running ads; otherwise it is "not running" and left out of the overall.
7. **Questions.** Ask only what Quiver didn't answer: the site or the social accounts when step 2 found none, and an owner per channel when memory has none. Confirm rather than re-ask: the line from step 2, then "Audit both accounts?"

## Method

Load `references/method.md` for the checks per channel, their points and their evidence.

1. **Each channel is a list of checks with points that sum to 100.** A check passes or fails with evidence (URL, query, metric and value, or matched line), or is not run when its adapter is missing. Channel score = points earned divided by points available, times 100, rounded. A not-run check leaves the available points and is named in the coverage line. Fill the check table first, then work the score out from its rows: add the points of the passes, add the points of the passes and fails, divide. Write both sums on the channel's score line, and add them up again from the table before saving.
2. **Website** with the `browser` adapter (home and key pages, desktop and a 375 px mobile viewport) and the `analytics` adapter (signup event in the last 28 days). Messaging checks compare page copy with `messagingPillars`, `proofPoints` and `wordsToAvoid`.
3. **SEO** with the `search-console` adapter (indexed pages, clicks, queries, positions) and `analytics`. Non-branded means a query with no term from `brand_terms`. With Treg connected, referring domains and keyword difficulty add a check; without it, that check is not run and the coverage line says Treg would add backlink and difficulty data.
4. **AI visibility** from the latest `ai-visibility` run: the channel score is that run's set score, weighted by prompts across sets, with the rollups as the checks behind it. When no run exists, or the person re-runs this channel, run `artemis:ai-visibility` in `run` mode first and use its result.
5. **AI readiness** from the latest `agent-readiness` audit, reported as "passes N of M" and never converted to 0 to 100. When none exists, or the person re-runs this channel, run `artemis:agent-readiness` first. Its fix decisions stay with that skill; this audit links them.
6. **Social.** The `social` adapters expose `schedule` and `post` only, so they cannot read posts or followers: say that, and never say an adapter was unreachable unless a call failed. Score SO1 and SO2 from the `browser` read of the public profile and SO6 from `analytics`, and mark SO3 to SO5 `not run` with "the social adapter exposes no read operation". With Treg connected, follower data comes through Treg.
7. **Paid** from `analytics` (paid sessions by UTM, conversion events on paid landing pages) and the public ad libraries through `browser`. The audit never reads or changes budgets or spend.
8. **Missing adapters.** A required adapter that is missing stops that channel's step: the channel is "not scored" with the line "This channel needs <category> (<tools>). Connect one and run again." The other channels still run. Never estimate a number a missing tool would have supplied. A channel that is not scored shows no number at all, in the artifact or the final message: no stored snapshot, no earlier value, no partial score.
9. **Overall.** The mean of the channels scored 0 to 100. AI readiness sits beside it as N of M and is not averaged. Channels not scored or not running are left out and named.
10. **Compare** each channel with the last audit: score then, score now, checks that changed.
11. **Top fixes.** Rank every failed check by points lost, then by how many other checks it blocks. Take at most five. Drop any that has an open task or a pending decision, and any AI readiness fail (agent-readiness raised its own). Each fix names an owner and a due date.
12. **Record.** `record_metrics` with one row per scored channel (`source: "custom"`, `metric: "audit_<channel>_score"`, `period: "point"`) and the AI readiness pair (`aeo_passes`, `aeo_applicable`) when this run produced the audit.

### Re-running one channel

When the request names one channel, only that channel's result changes:

1. `get_artifact` on the latest audit. Its text is what you edit.
2. Run the named channel's checks only, and record only that channel's metric row.
3. Replace the named channel's section and its scorecard row, with today in Scored on. Then recompute the overall from the scorecard, re-rank the top fixes across all channels, and update the title block and the coverage line.
4. Copy every other scorecard row and channel section from the old text exactly as it is: score, checks passed, last audit, change and date, on "not scored" and "not running" rows too. Evidence keeps its exact words, including a word from `wordsToAvoid` quoted as what the check found, and copied sections get no added notes: the Scored on dates already show what was not re-run. A newer result in Quiver for another channel does not go in; it waits for a re-run of that channel. If an old row looks wrong, leave it and say so in the final message.
5. Before saving, put the old and new text side by side and compare each scorecard cell, then each channel section. Only the named channel's row and section may differ. Put back anything else that changed, then `update_artifact` on that same audit.

## Output

- **Deliverable.** Follows `references/marketing-audit-template.md`: scorecard, the six channel sections, top fixes, coverage. Match the specificity of `references/example-burrowcache.md`, not its channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Marketing audit: <site> <YYYY-MM-DD>", skill_used: "artemis:marketing-audit", tags: ["artemis", "marketing-audit", "<audience slug>"])`. A single-channel re-run is `update_artifact` on that artifact.
- **Score.** The audit against the rubric, routed by conventions section 6.
- **Ends with.** One `yes_no` decision per top fix, at most five: "Create the task '<fix>' for <owner>, due <date>?", with the points lost as the reason and the check's evidence as the link, and the action `{ "skill": "marketing-audit", "params": { "carry": "create-task", "title": "<fix>", "owner": "<owner>", "due": "<YYYY-MM-DD>" } }`. A yes is carried out with `create_task`, then `complete_decision(id, result_url)` with the task link, or `complete_decision(id, error)`.

## Pitfalls

- Turning AI readiness into a percentage. It is N of M.
- Scoring a channel with a missing adapter by estimating. Not scored is the honest result.
- Counting a not-run check as a fail. It leaves the available points.
- Averaging a channel the team does not run (paid with no paid traffic) into the overall.
- Re-running every channel when the person asked for one.
- Raising more than five fixes, or raising a fix that already has a task.
- Treating branded clicks as SEO performance. The non-branded split is the one that says whether search finds the brand.
- Judging messaging by taste. A messaging check passes when the page uses a pillar from context and no word from `wordsToAvoid`.

## Related

- `artemis:seo-audit`: the full SEO audit behind a weak SEO score.
- `artemis:ai-visibility`: the run behind the AI visibility channel.
- `artemis:agent-readiness`: the twenty checks behind AI readiness.
- `artemis:cro`, `artemis:copywriting`: fixes for a weak website score.
- `artemis:social`: fixes for a weak social score.
- `artemis:daily-review`: the numbers this audit reads from metric snapshots.
