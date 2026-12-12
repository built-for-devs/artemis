---
name: marketplace-listings
description: "When the person wants the product listed in the marketplaces and directories its audience uses, or wants existing listings checked and refreshed. Also use when they say 'which marketplaces should we be in', 'write our listing for X', 'our listings are out of date', 'app directory submission', or, casually, 'do we need to be on that marketplace'. For general directory and backlink submissions, see directory-submissions. For review sites, see review-sites."
metadata:
  artemis-inputs: "audience, marketplace (optional), listing requirements pasted from the form or docs"
  artemis-reads: "positioning, audience, messaging, voice, proof"
  artemis-pulls: "research, competitors, artifacts"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "marketplace-listing-set"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Marketplace listings

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

A marketplace listing is a page the audience finds when it searches inside a platform: a cloud provider's marketplace, an IDE extension gallery, a CI or hosting marketplace, a package registry page, an app directory, an MCP server directory. This skill chooses which ones are worth the effort, writes one listing each from the same facts, and keeps the set current as positioning, pricing and the product change. It never submits anything.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, the audience entry, `messagingPillars`, `keyDifferentiators`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`.
2. **Lists.** `list_artifacts(type: "other")` filtered to the tag `marketplace-listings` for earlier sets; `list_research_entries` for where the audience says it found tools; `list_competitors` and `get_competitor` for where competitors are listed, as recorded.
3. **Memory.** `recall(query: <the task>, scope: "me")` and `recall(query: <the task>, scope: "workspace")` when the memory tools exist.
4. **Rubric.** `get_rubric(output_type: "marketplace-listing-set")`; else offer `references/marketplace-listing-set-rubric.md` (conventions, section 5).
5. **Questions.** Ask only what Quiver does not answer: the marketplace's listing requirements (field names, limits, review rules, fees), pasted from the form or docs, and the owner. Never state a limit or a review rule you were not given: a field with no pasted limit is written to the template's default length and marked "limit unconfirmed". Confirm the audience from context in one line. Nothing is asked in an unattended run (conventions 11a). Missing requirements, limits, an owner, URLs or assets are never a missing input under 11a item 6 for this skill: each is an assumption in the final message and a line in the submission plan's Unknown column, never a decision of any type.

## Method

Load `references/method.md` for the scoring table and the facts sheet.

1. **Take stock.** Read earlier listing sets. Make a table of marketplaces already covered with their status (draft, submitted, live) and the date each listing was last written. If a listing exists, step 6 applies to it.
2. **Build the candidate list.** From research quotes (where did they find tools like this), competitor records (where they appear), and the person. Add only marketplaces with evidence the audience uses them. A marketplace with no evidence is listed under skipped options with that reason.
3. **Score each candidate** on four things, each 0 to 5 with the evidence written beside it: audience presence, product fit (does the platform accept this kind of product), effort (review, security questions, fees, revenue share, as given), and discovery (does the platform's own search or featured placement bring buyers, per the person or research). Every row in the scoring table has all four numbers with evidence beside each, never "not scored". The one exception is the quick answer below, whose effort reads `not scoreable: nothing supplied` when every effort item is unknown. Every marketplace named in research, in a competitor record or in the request is scored on all four, and one with no evidence anywhere goes under Skipped with that reason. Rank by the sum; recommend the ones at or above the line the person sets, defaulting to the top three. Ties go to the lower effort.
4. **Write one facts sheet.** Name, one-line description, category, pricing line, supported platforms or languages, support URL, docs URL, changelog URL, and the five claims the listings may make, each tied to a `proofPoints` entry or a docs page. Every listing is built from this sheet so the set stays consistent.
5. **Write each listing** for every marketplace you recommend (when its requirements were not pasted, use the template's default lengths and mark them unconfirmed, so each recommended marketplace gets a listing and a decision): to its marketplace's fields as pasted: title, short description, long description, tags, screenshot list (what each shows and its caption), links, pricing text. Fit each field to its stated limit and show the exact count in the limit's unit (characters for a character limit), never "about" or an estimate. If no limit was given, write to the template's default length and say the limit is unconfirmed. Write the audience's job first, then what the product does, then proof.
6. **Refresh existing listings.** For each live or submitted listing, compare every field to the current facts sheet and `positioningStatement`, `proofPoints`, pricing and docs links. Take the current price from `businessModel`, the claims from `proofPoints` and the links from the facts sheet in the earlier set. Mark every field of every listing current, stale or missing in the Existing listings table, and write replacement text only in the rows marked stale or missing. A current row carries no replacement text.
7. **Plan the submission.** Per listing: who submits, what the person needs ready (accounts, assets, verified domain, security or compliance forms as the marketplace requires), and the review path as described by the person. List what is unknown. When no owner is given, the plan says `owner not given`, and the handoff task is created unassigned with `owner not given` in its description.
8. **Score and decide.** Score against the rubric, then raise one `yes_no` decision per recommended listing (Output), and no other decision: no `answer` decision for requirements, owner or claims, even when limits are unconfirmed. Unconfirmed limits and unknowns go in the decision's summary. The run never stops to ask.

## Output

- **Deliverable.** Follows `references/marketplace-listing-set-template.md`, every section in order and within its word range. Match the specificity of `references/example-kestrel-ci.md`, not its lengths, marketplaces or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Marketplace listings: <subject> <YYYY-MM-DD>", skill_used: "artemis:marketplace-listings", tags: ["artemis", "marketplace-listings", "<audience slug>"])`. A same-day rerun uses `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** One `yes_no` decision per listing: "Submit the <marketplace> listing as drafted?", with the score, the biggest reason and the evidence link (the marketplace's requirements page or the research entry). Raise it for every recommended listing, drafted to confirmed or unconfirmed limits; these are the run's only decisions. Action: `{ "skill": "marketplace-listings", "params": { "mode": "handoff", "marketplace": "<name>", "artifact_id": "<id>" } }`.

### Quick answer on one marketplace

For a question like "do we need to be on <marketplace>", read context, research and competitor records, then answer in the session with no artifact. The answer always has three parts, even when the records say little:

1. **Audience evidence**, scored 0 to 5 for presence: the research ids and competitor records that mention the marketplace, or "no research entry or competitor record mentions it" scored 0. Finding nothing is the evidence; say so.
2. **Effort**, scored 0 to 5 on the method's scale: list review, security questions, fees and revenue share, each as pasted or "unknown, not supplied", never from memory. When every item is unknown, write `not scoreable: nothing supplied` in place of the score, and say pasting the requirements would settle it. Never say what this kind of marketplace usually requires: no typical review, fee, percentage or timeline.
3. **Recommendation**: list, skip, or list once the requirements are pasted, with the one reason from the two scores.

### Handoff mode

Runs only on a decision answered yes. A request to submit ("Submit the <marketplace> listing") is not an answer. For that request, find the drafted listing with `list_artifacts`, check `list_decisions(status: "answered")` for a yes on it and, when there is none, raise the `yes_no` decision above (or reuse the pending one), say that nothing was submitted and stop: no task, no `complete_decision`. `create_task` for the owner (unassigned, with `owner not given` in the description, when no owner was given) with the final field text, the asset list and the submission checklist, then `complete_decision(id, result_url)` with the task URL, or `complete_decision(id, error)`. The skill does not submit; a person does.

## Pitfalls

- Choosing marketplaces by prestige instead of audience evidence.
- Writing a limit from memory. Use the pasted requirements or mark it unconfirmed.
- Letting listings drift apart: different pricing lines, different taglines, a claim in one and not in another.
- Long descriptions that open with the company instead of the developer's job.
- Rewriting current fields during a refresh and changing text that was approved.
- Claims with no `proofPoints` entry, such as install counts or ratings.

## Related

- `artemis:directory-submissions`: when the person wants general directories and link listings.
- `artemis:review-sites`: when the target is a review site and a plan to collect reviews.
- `artemis:integrations-marketing`: when the listing is for one integration with a partner.
- `artemis:product-marketing`: when positioning and proof points need updating before listings can be refreshed.
