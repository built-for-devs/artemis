# Method detail

## Preflight checks

| Check | Passes when | On failure, the error text |
|---|---|---|
| Decision status | `answered` | skipped, not completed |
| Answer | yes | skipped, not completed |
| Action skill | `social-publish` | skipped, not completed |
| Parameters | `artifact_id`, `post_id`, `platform`, `mode` present; `scheduled_at` present for `schedule` | "Missing parameter: <name>" |
| Adapter | `social` adapter connected and supports the platform | "No social tool supports <platform>. This step needs a social tool that does (<platform> itself, Typefully or Buffer). Connect one and run again." |
| Text match | artifact post starts with the opening line quoted in the decision summary | "Draft changed after approval" |
| Length | X 280 characters or fewer for a standard account; LinkedIn 3,000 or fewer. Counted as below | "Over the <platform> limit by <n> characters", or "Length not confirmed: about <n> of <limit> characters" |
| Links | exactly one, with `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` | "Link count or UTMs wrong" |
| Vocabulary | no `wordsToAvoid` word | "Contains a word the brand avoids: <word>" |
| Placeholders | no leftover placeholder text, such as a bracketed blank or "TODO" | "Placeholder text left in the post: <text>" |
| Time | `scheduled_at` is after the current time | "Scheduled time had passed" |

A decision skipped for status, answer or action is reported in the run output and is not completed. A decision that fails any check after those is completed with the error, so the person sees it on the Decisions page.

## Counting the length

Count the exact string that goes to the social tool: every letter, space, line break and the whole link. On X, count each link as 23 characters, however long it is, and say so: `Length: 214 of 280 characters (counted with code, link as 23)`.

**With code.** When the session has any tool that runs code, use it and report its number. Pass the text as data, not inside a shell string that could change it, and do not count a line break the command adds at the end.

**By hand.** When no tool runs code, do not write a total from a look at the text. Build it:

1. Split the text into pieces of at most eight words, and the link into its address and each UTM parameter.
2. Write each piece with its own count, including the space or line break after it. A blank line between paragraphs is two line breaks.
3. Add the pieces of each paragraph, then add the paragraphs, the breaks and the link.
4. Report the total rounded to the nearest 10, with "about" and the sum it came from: `Length: about 620 of 3,000 characters (counted by hand: 84 + 2 + 251 + 2 + 163 + 2 + 118 = 622)`.

A hand count can be off by a few percent. When it is within 10% of the limit, on either side, count again word by word. The post passes only when both counts are under the limit by at least 5 characters. It fails as over the limit when both are over. Anything else fails with "Length not confirmed": sending a post that may be over is not an option.

**Short post: the word bound.** When the post is clearly short and no code tool exists, an upper bound is enough. A word is any run of non-space characters, bullets, hashtags and emoji included. Count the words per paragraph, allow 15 characters for each (a word of 13 characters or more counts at its own length plus 2), and add the link: its full length, or 23 on X. `Length: at most 1,010 of 3,000 characters (word bound: (21 + 30 + 9) words x 15 + 110 link = 1,010)`. The bound is an upper bound, not an estimate: no "about", no rounding, no recount, and it passes when it is under the limit. When it is not under the limit, do the piece count above. On X, at 15 characters a word, the bound passes only about 17 words, so most X posts take the piece count.

The sum goes in the `Length` line every time, also when the post is clearly short. A hand or word-bound `Length` line with no `=` in it was not counted: fix it before the send call. A code line says "counted with code" instead. The publish record repeats the same line.

## Idempotency

A decision is carried out once. The decision's status moves from `answered` to `done` or `failed` when `complete_decision` is called, and that is the only guard. After a send, call `complete_decision` before any other write. If `complete_decision` itself fails twice, print the result URL in the session with "Decision not completed: <error>" so the post is not sent again by hand.

## Ordering

Several answered decisions run in order of `scheduled_at`, earliest first, with `post` mode first and any decision with a missing parameter last. Two posts on the same platform less than 20 minutes apart both go out; the skill reports the gap and does not move either.

## The adapter result

| Mode | `result_url` is |
|---|---|
| post | the URL of the live post |
| schedule | the URL the social tool gives for the scheduled item (a Typefully or Buffer draft link, or the platform's scheduled-post link) |

## Distribution record

Call `add_distribution` with the content item's id, `channel` set to the platform, and the post URL. Skip it when `content_id` is absent from the action params.
