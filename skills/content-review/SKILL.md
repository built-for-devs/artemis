---
name: content-review
description: "When the person wants an editorial pass on a piece of content before it goes anywhere: voice, principles, claims and vocabulary checked against the workspace's context, and a bylined piece against its author's voice, with numbered findings and replacement text. Also use when they say 'review this draft', 'check this against our voice', 'edit pass on the post', 'is this on brand', 'does this sound like <name>', 'fact-check the claims in this' or 'can you look this over'. For writing the draft, see content-draft. For line-level copy polish on marketing pages, see copy-editing. For scoring a page's conversion, see cro."
metadata:
  artemis-inputs: "content id, pasted text or URL, audience, byline or author voice (optional)"
  artemis-reads: "positioning, audience, messaging, voice, authorVoices, proof"
  artemis-pulls: "content"
  artemis-writes: "artifact, task"
  artemis-adapters: "none"
  artemis-output-type: "content-review"
  artemis-public: "false"
  artemis-decision: "none"
---

# Content review

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only: `positioningStatement`, `productCategory`, the audience entry, `messagingPillars`, `keyDifferentiators`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `authorVoices`, `customerLanguage`, `proofPoints`.
2. **The piece.** A content id or slug: `get_content`. Pasted text or a URL: use it as given and say in one line "This is pasted text, not a Quiver record." Never ask for text that is already in the request. When the piece is in Quiver, `list_content(status: "published")`, then `get_content` on rows tagged with the same audience, gives two or three published pieces to compare voice against.
3. **Byline and voice.** Take the byline from the request, the record's `author` or the text itself, pick the author voice by conventions section 4a, and read it with `get_author_voice`. Say in the audience line which voice the piece is checked against: "By Marit Solheim, checked against her author voice." A byline with no voice is checked against `brandVoice`, and the line says so. For a bylined piece, compare with published pieces by the same author where there are any.
4. **Memory.** `recall(query: "editorial review", scope: "me")` and `scope: "workspace"` when the memory tools exist: what this person always cuts or always keeps.
5. **Rubric.** Call `get_rubric(output_type: "content-review", audience)`. When there is none, score against the shipped one in `references/content-review-rubric.md` and say so in the score line.
6. **Audience.** Confirm it in one line: "Audience: <slug>, from the piece's tags." When the piece names none and context has several, take the audience the piece's wording fits best (else the first in context), say that in the line, and go on in an unattended run (conventions 11a), with no decision; with a person in the session, ask "Which audience is this for?"

## Method

Load `references/method.md` for the claim-classes table and the finding format.

1. **Read it as the audience.** One pass with no marking: what is the piece's claim, who is it for, what does it ask the reader to do? Write those three in a line each. If you cannot, that is finding 1.
2. **Check against principles.** Compare the piece with `positioningStatement`, `messagingPillars` and the principles stated in `brandVoice`. A piece contradicts positioning when it names a category, audience or differentiator the context does not; it drifts when it argues something context neither supports nor rules out. Contradictions are `high`; drift is `medium`.
3. **Check voice.** Compare register, sentence length, person and punctuation against `brandVoice` and the published pieces from intake. Quote the sentence, name the rule it breaks, give a replacement. With an author voice, compare person, rhythm, structure and openings against that voice instead, and names, spelling, punctuation and banned words against the company (conventions section 4a). A sentence that sounds like the company in a bylined piece is a finding; a sentence that sounds like the author is not, even where `brandVoice` would put it differently. Every replacement is written in the author's voice.
4. **Check vocabulary.** Search the piece for each word in `wordsToAvoid`. Every hit is its own `high` finding with its location and a replacement, even a single use. With an author voice, do the same for its `bannedPhrases` (`high`) and its own `wordsToAvoid` (`medium`), and name whose list each hit is on. Note where `wordsToUse` and `customerLanguage` would have fit. Find terms the piece uses for the product or the problem that differ from context's terms.
5. **Check claims.** List every figure, name, date, comparison, product behaviour and customer reference. Give each exactly one class from `references/method.md`: sourced (`proofPoints`, a research entry, a cited public source), weaker source, unsourced, contradicted or product behaviour. A figure or customer count that differs from the matching `proofPoints` entry is contradicted: quote both figures. A claim the author says is right "from a slide" or from memory has no source until one is named. Unsourced and contradicted claims are `high`. Print the claims as a table: claim, class, severity. Do not search the web to rescue an unsourced claim; list what source would settle it.
6. **Check economy.** Mark paragraphs that repeat another, openings that delay the point, hedges and filler. These are `low` unless they bury the thesis, then `medium`.
7. **Write findings.** Numbered, each with: location (heading and sentence), dimension, severity, the problem in one sentence, replacement text or "cut". Never rewrite whole sections; quote and replace.
8. **Score** against the rubric, fresh: set aside your notes' conclusions and score the piece on the rubric's dimensions, with voice scored against the author's voice when there is one. When the `reviewer` agent exists, run it on the piece and the rubric only, plus the author voice when there is one, then merge its findings with yours by number. In chat, do the same pass inline.
9. **Give the verdict.** At or above `high`: ship, with findings optional. Between: revise, apply the `high` findings and rereview. Below `low`: return to `artemis:content-draft` with this review as the brief. Create one `create_task` per `high` finding that needs a source or a person's decision.
10. **Save.** As in Output. No decision: this skill reviews, it does not approve.

## Output

- **Deliverable.** Follows `references/content-review-template.md`, every section in order and within its word range. Match the specificity of `references/example-grainline.md`, not its lengths or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Content review: <piece title> <YYYY-MM-DD>", skill_used: "artemis:content-review", tags: ["artemis", "content-review", "<audience slug>"])`. Same-day rerun on the same piece: `update_artifact`.
- **Score.** Against the rubric. The review is not a gate and ends with no decision, so leave `score` off `save_artifact` and print the score and the verdict in the final message. The verdict in step 9 is "Ship", "Revise" or "Return to content-draft". A person reads it and decides in whatever tool holds the draft.
- **Ends with.** No decision. The last lines are the artifact link, the coverage line (what was read; the author voice, or why the company voice was used for a byline, with the offer to draft one where conventions section 4a makes it; pieces compared; missing fields) and the score.

Before you finish: findings numbered with a location each; every `wordsToAvoid` hit listed; every claim classed; rubric looked up with `get_rubric`; one `save_artifact`; verdict named; no `create_decision`.

## Pitfalls

- Rewriting the piece. The review quotes and replaces; the drafter redrafts.
- Rescuing an unsourced claim with a plausible number. List the source that would settle it.
- Calling a banned word fine "in context". Every `wordsToAvoid` hit is listed.
- Editing the author out. A replacement that turns "I" into "we", or an author's rhythm into the company's, is wrong when the piece has an author voice.
- Reviewing for taste. A finding names a rule from context, the author voice, the rubric or the claim classes.
- Findings with no location. A finding the author cannot find is not a finding.
- Approving. Nothing here publishes or advances the piece.

## Related

- `artemis:content-draft`: where a piece scoring below `low` goes back to.
- `artemis:copy-editing`: line-level polish of marketing copy.
- `artemis:context-proposal`: drafts an author voice for a person who has none.
- `artemis:content-publish`: acts only on a decision answered yes, never on a review.
- `artemis:rubric`: to save and edit the review rubric in the workspace.
