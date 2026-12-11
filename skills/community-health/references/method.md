# Method detail

## Definitions

| Term | Definition |
|---|---|
| Thread opened | a top-level post created during the period |
| Eligible | opened at least the reply target (default 24 hours) before the period ended |
| Unanswered | an eligible thread with no reply from anyone after the reply target |
| Time to first reply | opened time to the first reply by anyone other than the asker |
| Answered first by a member | the first reply came from a member who isn't on the team |
| Active member | posted a thread or a reply during the period |
| Helper | gave a reply to someone else's thread |
| Went quiet | gave 3 or more replies to others in the previous period and none in this one |

The team list comes from the person; without it, "answered first by a member" is not computed and the row says so.

## Measures

```
unanswered share   = unanswered / eligible
member-first share = threads answered first by a member / eligible threads that were answered
```

Worked example. 45 eligible threads, 3 unanswered, 42 answered, 23 answered first by a member.

```
unanswered share   = 3 / 45  = 6.7%
member-first share = 23 / 42 = 54.8%
```

## Rising topic

A topic is rising when count >= 5 and count >= 2 * max(previous, 1). With no previous report, previous is 0.

| Topic | This | Previous | Rising |
|---|---|---|---|
| Rate limit configuration | 11 | 4 | yes: 11 >= 8 |
| Comparison with another gateway | 6 | 3 | yes: 6 >= 6 |
| Plugin install errors | 9 | 8 | no: 9 < 16 |

## What a rising topic looks like

| Pattern in the threads | Reading |
|---|---|
| the same question with different wording, answered with the same link | docs gap: the page exists and is not found, or is unclear |
| the same error text, different setups | probable bug: create a task for engineering with three thread links |
| "versus X", "switch from X", "does it do what X does" | comparison: a research entry; may feed `competitors` |
| "can it do Y", no existing answer | request: route to `artemis:feedback-capture` |

## Reply draft rules

1. Answer in the first sentence, or ask the one question needed.
2. One full `https://` link in the draft text, from a content record (`get_content` returns the URL, `list_content` does not) or a URL the person supplied. No placeholders: with no URL on record, no link.
3. Under 90 words.
4. No promise of a fix or a date, even when the person's request asks for one; no feature not in context.
5. In `brandVoice`, with the asker's words from the thread.
6. When an engineer is needed, the draft says the team will look at it, and a task exists for the owner.
7. Never reply to a thread that now has an answer; recheck status before saving.

## Silent rule

For a recurring run: no unanswered thread past the reply target and no rising topic produces one line, `community-health: nothing new (threshold 1 unanswered thread or 1 rising topic).`
