# Paste output template

The shape of every `paste` result shown in the session. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, in order) and **Voice notes** (what the section must and must not do). Destination rules are in `destinations.md`; secret patterns in `secret-patterns.md`.

## Secret check

- **Purpose:** the person sees, before anything is copied, whether the content holds a key, token or `.env` value.
- **Length:** 0 words when nothing matched; 15 to 40 words per hit.
- **Structure:** omitted when clean. On a hit, one line per match: the type and the masked value (first 4 and last 4 characters), then the question "Continue, redact, or abort?" Nothing below this section is produced until the person answers.
- **Voice notes:** never print the unmasked value. Abort is the default.

## Preview

- **Purpose:** the person copies the cleaned text, or checks what was put on the clipboard.
- **Length:** the cleaned content itself; no added words.
- **Structure:** one line naming the destination, then the cleaned text in one code fence (plain, Slack, Notion, X, LinkedIn, email, GitHub). For `markdown`, the rendered markdown instead of a fence. For `email rich` and `html`, the path of the HTML file opened instead of a preview.
- **Voice notes:** the content is the person's; change formatting only, never wording.

## Cleaning summary

- **Purpose:** the person knows what was stripped and whether the clipboard holds the result.
- **Length:** 10 to 40 words.
- **Structure:** one line: counts of ANSI codes, box-drawing characters and prompt artifacts removed, blank lines collapsed, the character count against the destination limit when there is one, and "copied to clipboard" or "not copied (no shell)".
- **Voice notes:** numbers, not adjectives.

## Warnings

- **Purpose:** the person fixes length or link placement before pasting.
- **Length:** 0 to 60 words.
- **Structure:** omitted when there is nothing to warn about. Otherwise a short list: over-limit overage for X or LinkedIn with a trim offer, and for X or LinkedIn the URLs pulled out of the body with the line "Links go in the first comment (LinkedIn) or the reply (X)."
- **Voice notes:** offer the trim; never trim or truncate on the person's behalf.
