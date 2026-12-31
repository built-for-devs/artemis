# Method detail

## Structure per format

| Format | Shape | Length |
|---|---|---|
| `blog_post` | Problem as the reader meets it, why the usual fix fails, the approach with one worked example, where the product fits, the next step | 200 to 1,600 words, set by the evidence |
| `doc` | Task title, prerequisites, numbered steps each with one expected result, troubleshooting table, next step | 400 to 1,200 words |
| `social_thread` | Claim in post 1, one supporting point per post, one concrete example, one link in the last post | 5 to 9 posts, 40 to 70 words each |
| `video_script` | Hook sentence, the problem on screen, the demonstration in steps with what to say and what to show, the close with one next step | 300 to 700 spoken words |

A post for the `Onboarding Setup` or `First Value` stage carries commands and a result the reader can check. A post for `Discovery` carries an argument and one example. Match the stage the pillar names.

The evidence sets the length. Count the sourced facts before drafting: six facts make a post of about 300 words, and twenty make one of about 1,200. Never write a sentence to reach a length.

## The claim-checking pass

First read the body one sentence at a time. Each sentence is a row in the evidence table, a question to the reader, an instruction that states no fact, or, in a piece with an author voice, a signature phrase that states no fact. A checklist item, how-to step or code comment that says how something behaves is a claim and needs a row. Cut every other sentence.

Then, for each sentence that contains a number, a name, a date, a comparison or a verb of effect ("reduces", "prevents"):

1. Find the source: a `proofPoints` entry, a research entry id, a quote id, a supplied document, a public URL.
2. If the source supports a weaker claim than the sentence makes, rewrite the sentence to the weaker claim.
3. If there is no source, delete the sentence or rewrite it as a question the reader checks in their own docs, and list it in Gaps. It never stays in the body as a statement.
4. Write the row in the evidence table: claim, source, where it is used.

A sentence that describes how the product behaves needs the documentation or a `proofPoints` entry. Never infer behaviour from the product's name or category.

A first-person sentence is a claim about the author. What they did or saw ("I measured", "this bit me") is sourced only by their own words in the request, a research entry or a quote; with none, make the point without the "I" if it has its own source, or cut it. What they recommend ("I'd start with the failed deliveries") may also follow from rows already in the table: its row names their ids. The author's voice never supplies the experience.

## The voice pass

Run it on a piece with an author voice, after the claim check, with the voice from `get_author_voice` beside the draft.

1. **Opening.** The first paragraph opens the way `sentencePatterns` says.
2. **Middle.** Read the two middle sections alone. A voice most often goes flat there. Rewrite sentences that could be anyone's in the author's rhythm, without adding a claim.
3. **Phrases.** Each signature phrase is used where its note says, once at most.
4. **Words.** Nothing from the author's `wordsToAvoid` or `bannedPhrases`, and nothing from the company's `wordsToAvoid`, even in a signature phrase.
5. **Company rules.** Names, spelling and punctuation follow the company.

A sentence changed here goes back through the claim check.

## Choosing the one next step

Take it from the pillar's call to action in the content strategy. When there is none, pick by journey stage: `Discovery` posts end on a related post, `First Impression` posts on a quickstart, `Onboarding Setup` and `First Value` posts on the next doc step, `Adoption` posts on a changelog or integration page. One link per step. Two links means no step.

## Overlap test

Two posts overlap when they would answer the same search or the same question from the same audience. Same topic with a different argument or a different audience does not overlap. State which test the draft passed in the brief.
