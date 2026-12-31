---
name: site-copy
description: "When the person wants the copy for specific website pages written from the messaging: homepage, product, pricing, about, comparison, security, docs landing. Also use when they say 'write the homepage copy', 'copy for the pricing page', 'site copy', 'put the new messaging on the site', 'rewrite these pages', 'open a PR with the copy', or the casual 'the site still says the old thing, fix it'. For page structure, see site-architecture. For the designer's brief, see page-brief. For a single piece of copy outside the site, see copywriting."
metadata:
  artemis-inputs: "page list (names or paths), audience, page briefs when they exist"
  artemis-reads: "positioning, audience, messaging, voice, proof, objections, aiVisibility"
  artemis-pulls: "artifacts, content, research, visibility"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "publish (optional)"
  artemis-output-type: "site-copy"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Site copy

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

Site copy writes one artifact per page, each built from the messaging for one audience, each with a claims ledger that ties every claim to a proof point. When the workspace's `publish` adapter is connected and the repo path is known, a yes on a page's decision opens a pull request with that page's copy. The skill never merges.

## Which mode

When the request is a yes to a page decision ("Yes, open the PR for <path>"), do not write copy. Call `list_decisions(status: "answered")`, take the one whose `action.skill` is `site-copy` and whose path matches, and go straight to "On a yes" below. Otherwise run Intake and Method.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory`, `coreProblem`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `messagingPillars`, `keyDifferentiators`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`, `objections`, and `aiVisibility` when present.
2. **Messaging must exist.** `messagingPillars` has to be filled. When it is empty, stop and offer `/artemis:messaging-doc`. When a messaging doc exists (`list_artifacts(type: "messaging")`), read it: its ladders, objection answers and four-length message are the source for this copy.
3. **Page inputs.** `list_artifacts(type: "landing_page")` for page briefs titled "Page brief" and for earlier site copy on the same pages. `list_artifacts(type: "other")` for a site architecture. `list_content(content_type: "landing_page")` for existing page copy kept in Quiver. When the page's current text lives only in the site repo, ask the person to paste it.
4. **Audience evidence.** `list_research_entries` and `list_quotes` for the audience: the words visitors use and the questions they ask.
5. **AI visibility (when `aiVisibility` is present).** `get_visibility_history` for each set, latest run, and read the prompts where the brand is absent or uncited. Each gap names a page that should answer it.
6. **Memory.** `recall(query: "site copy", scope: "me")` and `recall(query: "site copy", scope: "workspace")` when the memory tools exist.
7. **Rubric.** `get_rubric(output_type: "site-copy", audience)`. When there is none, offer the shipped one in `references/site-copy-rubric.md`.
8. **Questions.** Ask only what Quiver didn't answer: the page list when not given, the repo and path for each page only when a PR is wanted, and the page's one job when there is no brief. Confirm what context settles in one line, the first line of the final message: "Context says the audience is <slug> and the messaging has <n> pillars. Writing <pages> from those." In an unattended run (conventions 11a) ask nothing: a missing repo or path means the decision is the approve form, and the page's job is the one the page type implies. Write every page asked for; a page with a gap still gets its artifact, with the gap as an open item and a task, never a stopped run. A price comes from `businessModel`; a plan or figure it does not state is an open item.

   A PR is wanted only when the person asks for one or for PRs. When they did not, never ask for the repo or path anywhere: not in a question, a task, an open item, a decision or the Publishing table (it says "not requested"). The decision is the approve form.

## Method

Load `references/method.md` for the hero and section rules, the answer-first FAQ format and the PR carry-out.

1. **Set each page's one job.** From the page brief or site architecture; otherwise ask. A page has one job (convince a visitor to try, compare, price, orient, prove) and one primary call to action. A page asked to do two jobs is split in the proposal, and the person decides.
2. **Name the visitor and their question.** Where they arrive from (a search query, a link in docs, the nav) and the question in their head, in their words from quotes. The hero answers that question.
3. **Write the hero.** H1 of 12 words or fewer saying what it is and for whom, or the outcome, in the audience's words. Subhead of 30 words or fewer adding how or proof. A primary call to action with a verb and an object. Write the recommended version and two alternates; the recommended one goes on the page. Do not ask the person to choose among alternates unless they differ in claim.
4. **Write each section** to answer one question the visitor has. The heading is the question or the claim; the copy gives the answer; the proof sits next to the claim; a real code sample or interface element appears where a developer expects to see one. Copy comes from the messaging doc's pillars and ladders, restated for the page, not pasted.
5. **Answer the objections the page raises.** Pricing meets cost and lock-in; security meets data handling; comparison meets "why switch". Use the answers and proof from the messaging doc or `objections`. An objection with no proof is stated as an open item, not answered with copy that sounds sure.
6. **Write the FAQ in answer-first form.** The question is the heading, the first sentence is the complete answer in 60 words or fewer, detail follows. That first sentence is a full sentence with a subject and verb that answers the question asked: a yes/no question gets "Yes, <subject> <verb>..." or "No, ..."; a cost question gets "<Plan> costs <price> <per period or unit as businessModel states>." Never a bare "Yes.", a figure followed by a colon, or background before the answer. Take questions from research, quotes and, when present, the AI visibility prompts that name this page's topic. Include only questions real people ask.
7. **Write the meta and structure.** Title of 60 characters or fewer, description of 155 or fewer, one H1, a heading hierarchy without gaps, descriptive link text. Where the page defines the product or a term, begin with a plain definitional sentence ("<Product> is a <category> that <does what>").
8. **Build the claims ledger.** Walk the finished page sentence by sentence, meta, hero, sections, objection answers, FAQ and closing included. Every sentence that states a fact about the product, a price, a plan, a term, a customer or a number gets a row: where it appears, the `proofPoints` entry, research entry or context field, and whether that entry allows use on this page. A claim stays on the page only when its row says `yes`. A claim with no proof, or proof marked `no` or restricted to other pages, is cut from the copy (its row says `cut` under where it appears) and gets a task; never leave it on the page marked restricted. A number gets its period and method on the page.
9. **Keep pages consistent.** Product names, plan names and numbers match across pages, and links point to pages in the site architecture. A pricing figure must equal the pricing page's.
10. **Check the voice.** Match `brandVoice`; use `wordsToUse` and `customerLanguage`; no word from `wordsToAvoid`; no superlatives without a ledger row.
11. **Score each page** against the rubric and route by conventions section 6.
12. **First line of the final message.** Exactly one line, before anything else: `Using: audience <slug>, messaging pillars <n> (<names>), pages <list>.` Assumptions come after it.
13. **Before you finish.** Every page has its own artifact, one job, one call to action, a ledger and a `yes_no` decision. Every sentence on the page that states a fact or number, FAQ and objection answers included, has a ledger row marked `yes`; every other row is `cut` and the claim is gone from the copy. Every FAQ answer opens with a full sentence that answers the question. No page gets an `answer` decision.

## Output

- **Deliverable.** One document per page, following `references/site-copy-template.md`, every section in order and within its word range. Match the specificity of `references/example-pinetar.md`, not its channel mix, lengths or numbers.
- **Becomes.** One artifact per page: `save_artifact(type: "landing_page", title: "Site copy: <page path> <YYYY-MM-DD>", skill_used: "artemis:site-copy", tags: ["artemis", "site-copy", "<audience slug>"])`. Pages that do not convert (about, legal, help) use `type: "copywriting"`. A same-day rerun for the same page and audience calls `update_artifact`.
- **Tasks.** `create_task` for each claim with no usable proof and each objection left open, with the owner and the evidence needed. No task asks for the repo or path unless a PR is wanted.
- **Score.** Per page, against the rubric, routed by conventions section 6.
- **Ends with.** One `yes_no` decision per page (`per-item yes_no`).
  - The person asked for a PR, a publish adapter is connected, and the repo and path are known: "Open a PR with the copy for `<path>` in `<repo>`?" with `action: { "skill": "site-copy", "params": { "step": "publish", "artifact_id": <id>, "repo": <repo>, "path": <path> } }`.
  - Otherwise, including when no PR was asked for: "Approve the copy for `<path>` as final?" with `action: { "skill": "site-copy", "params": { "step": "approve", "artifact_id": <id> } }`.

  Each decision carries the page's score, the biggest reason and the evidence link. Without `create_decision`, end with the conventions Decisions block, one line per page.
- **On a yes (`step: "publish"`).** Runs only on a decision answered yes. First `get_artifact` for `params.artifact_id` and confirm the claims ledger has no rows marked no. Check only rows not marked `cut`; a `cut` row is a claim already removed from the copy. If a row still on the page says no or restricted, stop, say which, and complete nothing. Then, using the workspace's `publish` adapter (`open_pr_to_repo_path`), open a PR that changes only the named path, with the copy in the page's existing format and a body listing the claims ledger. If the file's format is not known, stop and ask which file holds the page. Never merge. Then `complete_decision(id, <PR url>)`, or `complete_decision(id, error: <message>)` when the adapter fails twice.
- **On a yes (`step: "approve"`).** `update_artifact_status` to the workspace's approved status, then `complete_decision(id, <artifact url>)`. When no `publish` adapter is connected, the run says: "No publish adapter is connected, so nothing was opened. Copy is approved."

## Pitfalls

- Pasting the messaging doc's sentences onto the page. The page restates them for the visitor's question.
- Two primary calls to action. The page has one.
- Hero lines that need the category explained.
- Superlatives, "best-in-class" and similar. They carry no proof and fail the ledger.
- A number without its period and method.
- FAQ questions invented to fill space.
- Prices or plan names that differ between pages.
- Opening a PR that touches files other than the named path.
- Merging, or treating a yes as permission to merge.

## Related

- `artemis:messaging-doc`: the source for pillars, ladders and objection answers.
- `artemis:site-architecture`: which pages exist and what each is for.
- `artemis:page-brief`: what the designer needs for the page the copy goes into.
- `artemis:copywriting`: one-off copy outside the site.
- `artemis:copy-editing`: an editorial pass on existing copy.
- `artemis:ai-visibility`: the gaps that tell which pages need answer-first sections.
- `artemis:content-publish`: carries out approved blog and docs content; site pages go through this skill.
