# Drafting an author voice

How this skill turns a person's own writing, or a voice profile they already have, into an entry for `authorVoices`. The proposal then follows the same steps as any other context change: a person accepts it in Quiver. How other skills use a voice is in `artemis:conventions` section 4a.

## What it needs

| Source | Minimum | Rule |
|---|---|---|
| The person's own writing | three pieces, pasted, linked or in `list_content` under their `author` | They wrote it. A piece an agent drafted, or one an editor rewrote into the company voice, shows someone else's habits: leave it out and say so. |
| A voice profile they already have | the text, pasted or attached | Use the import table below. It needs no writing samples. |

With one or two pieces, draft only what both the samples and the person show, and say in the summary that the voice is thin. With none, and no profile, stop: ask for the writing in a session, or in an unattended run say what is needed. Never write a voice from a person's job title, their reputation or another author's voice.

When someone else asks for the voice, say in the summary whether the person it describes has seen it, and recommend that they read it before it is accepted. Everyone in the workspace can read a voice, so leave out contact details, health, family and anything else private in the samples.

## Steps

1. **Check that Quiver can hold it.** `get_context` returns `authorVoices` and the `get_author_voice` tool exists. If either is missing, this Quiver is older: say so in one line, print the finished voice, and submit nothing.
2. **Check for an existing voice.** Look for the person in the `authorVoices` list. When they are there, read the voice with `get_author_voice` and correct it. Never add a second voice for one person.
3. **Read each piece twice.** Once for stance: who the writer is to the reader, what they assume the reader knows, when they say "I". Once for mechanics: how pieces open and close, sentence length, paragraph length, questions, lists, contractions, where evidence goes.
4. **Keep what repeats.** A phrase or a habit goes in only when it appears in at least two pieces, or the person says it is theirs. Quote each signature phrase exactly and add when they use it.
5. **Leave the company out.** Skip anything `brandVoice`, `wordsToUse` or `wordsToAvoid` already says. When a habit breaks a company rule (a banned word, a spelling, a punctuation mark), leave it out and say so: the company's rule would win anyway.
6. **Ask about what samples can't show.** Samples show what a person writes, not what they refuse to write. In a session, ask one question: "Which words or phrases would you never write?" In an unattended run, leave `bannedPhrases` and `wordsToAvoid` empty unless a source states them, and say so.
7. **Fill the fields**, then test it: write two sentences in the voice about a fact from the samples and show them beside two of the person's own. They go in the summary, never in the voice.
8. **Propose** by the skill's Method, from step 3 on.

## Fields

| Field | What goes in it |
|---|---|
| `slug` | the name in lowercase with hyphens: `marit-solheim` |
| `name` | the name exactly as it appears in a byline, because skills match a piece's `author` to it |
| `role` | optional, one line |
| `identity` | one or two paragraphs (Quiver takes at most 2,000 characters in one value): stance, energy, who they are to the reader, when they say "I" |
| `signaturePhrases` | up to eight, each quoted, each with when to use it; only those step 4 keeps, even when that is one or two |
| `sentencePatterns` | rhythm, structure, opening and closing moves, one per item |
| `wordsToUse`, `wordsToAvoid` | the author's own; not a copy of the company's lists |
| `bannedPhrases` | phrases the person says they never use |
| `storyDomain` | optional: the kinds of examples they draw on, never a story told as fact |
| `examples` | optional: `{ "before", "after", "why" }` from edits the person really made |

Every list is an array of strings, except `examples`. A required list with nothing in it is `[]`, never a guess.

## Importing a profile

| Heading in the profile | Field |
|---|---|
| Identity | `identity` |
| Signature phrases | `signaturePhrases` |
| Sentence patterns | `sentencePatterns` |
| Vocabulary, use | `wordsToUse` |
| Vocabulary, avoid | `wordsToAvoid` |
| Banned phrases | `bannedPhrases` |
| Story domain | `storyDomain` |
| Before and after (a table: Before, After, Why) | `examples` |

Real profiles hold more than this. A paragraph, table or subheading inside a known section goes into that section's field: as Markdown in `identity`, as one item each in a list. Anything under another heading, and anything too long for its field, goes in a **Not placed** list in the summary with its heading and its text, and the person decides. Never drop a line silently, and never reword the person's own rules to make them fit.

## The proposal

A new voice is an `add` of one item. Its rationale names the pieces, or the profile, it came from:

```json
{
  "proposals": [
    {
      "field": "authorVoices",
      "op": "add",
      "items": [
        {
          "slug": "marit-solheim",
          "name": "Marit Solheim",
          "role": "Staff engineer",
          "identity": "The colleague who broke it last month and kept notes. Dry, exact, never above the reader. Says \"I\" only for things she ran herself.",
          "signaturePhrases": ["\"Boring, and that's the point.\" When she recommends the plain option.", "\"Check it yourself:\" Before a command the reader can run."],
          "sentencePatterns": ["Opens on a symptom the reader has seen, never on background.", "Short sentences carry the argument; one longer one explains the mechanism.", "Closes on one command or one link."],
          "wordsToUse": ["measured", "on this workload"],
          "wordsToAvoid": ["simply"],
          "bannedPhrases": ["Let's dive in"],
          "storyDomain": ["Outages with one clear cause"]
        }
      ],
      "rationale": "Drafted from three posts she wrote (cnt_41, cnt_44, cnt_52); both phrases appear in all three. She named the avoided word and the banned phrase herself on 2026-11-20. She has read the draft."
    }
  ],
  "source_note": "artemis:context-proposal, author voice for Marit Solheim"
}
```

Marit Solheim is invented. Changing a voice is a `correct` with `replaces: "<slug>"`, `item` holding the whole corrected voice, and `what_is_wrong`. Two people are two proposals in two calls, because a call takes one proposal per field.

When Quiver refuses the proposal, show its reason, fix what it names, and try once more. When it still refuses, print the payload and say it was not submitted.
