# Publish record template

The skeleton printed after every `artemis:social-publish` run. One record per decision. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**.

## Title block

- **Purpose:** tells a reader which decision was carried out and with what outcome.
- **Length:** 15 to 40 words.
- **Structure:** `# Publish record: <platform> <post id>`, then one line: decision id, mode, outcome (done or failed), time of the run, Quiver decision link.
- **Voice notes:** no adjectives.

## 1. Approved item

- **Purpose:** the reader confirms the right post was handled.
- **Length:** 20 to 80 words.
- **Structure:** a table:

  | Field | Value |
  |---|---|
  | Artifact | |
  | Post id | |
  | Platform | |
  | Mode | |
  | Scheduled for | |
  | Opening line | |
  | Answered by and when | |

- **Voice notes:** values are copied from the decision, not paraphrased.

## 2. Preflight

- **Purpose:** the reader sees every check that ran and its result.
- **Length:** 40 to 140 words.
- **Structure:** the four lines printed before the send, with the same numbers, then a table of the other checks. When the run stopped before those four checks, leave the lines out and say so under the table.

  ```text
  Length: <n> of <limit> characters (counted with code)
  or, with no code tool: Length: about <n> of <limit> characters (counted by hand: <a> + <b> + <c> + ... = <sum>)
  or, for a short post with no code tool: Length: at most <n> of <limit> characters (word bound: (<w1> + <w2> + ...) words x 15 + <link> link = <n>; on X, link as 23)
  Link: <count> link, UTMs <present or missing>
  Vocabulary: <none found or the word>
  Placeholders: <none found or the text>
  ```

  | Check | Result | Detail |
  |---|---|---|

- **Voice notes:** a failed check names the exact value that failed (the character count, the missing UTM, the word).

## 3. Result

- **Purpose:** the reader opens the post or sees why there is none.
- **Length:** 20 to 80 words.
- **Structure:** the result URL or the error text exactly as passed to `complete_decision`, then the distribution record status.
- **Voice notes:** one line per fact. No apology, no suggestion unless an unlock is needed, in which case one line naming the tool.

## Open decisions

- **Purpose:** what a person has to choose after a failure.
- **Length:** 0 to 60 words.
- **Structure:** a numbered list, each with the recommended answer.
- **Voice notes:** leave the section out on success.
