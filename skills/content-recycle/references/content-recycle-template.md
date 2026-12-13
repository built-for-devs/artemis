# Content recycle template

The skeleton every run of `content-recycle` fills. Each section has four parts: **Purpose**, **Length**, **Structure** and **Voice notes**.

## Title block

- **Purpose:** tells the approver which audience, how many posts were considered and how many redrafts follow.
- **Length:** 20 to 40 words.
- **Structure:** `# Recycle batch: <audience slug>`, then one line: date, window, threshold, owner, Quiver artifact link, number of redrafts.
- **Voice notes:** no tagline, no adjectives.

## 1. Candidates

- **Purpose:** the approver sees why these posts and not others.
- **Length:** 80 to 300 words.
- **Structure:**

  | Post | Published | Metric | Evergreen | Format gap | Last recycled | Score | Kept |
  |---|---|---|---|---|---|---|---|

  Scores are the parts and the total out of 10. List every post that scored 4 or more.
- **Voice notes:** metric cells carry the number and the metric's name; "performed well" is not a metric.

## 2. Redrafts

- **Purpose:** the approver reads each new piece and decides.
- **Length:** the range for the format in `references/method.md`, per redraft.
- **Structure:** one subsection per redraft: `### <format> from "<source title>" (decision <id>)`, a table:

  | Field | Value |
  |---|---|
  | Source | content id and live URL |
  | Format | content type |
  | What is new | the one thing the source did not carry |
  | Score | out of 10 |
  | Content record | Quiver link |

  then the full text of the redraft.
- **Voice notes:** the redraft stands alone; one link to the source; every claim has a `keep` row in the freshness table, and no claim marked `cut: no record` appears.

## 3. Freshness

- **Purpose:** the approver sees that the source's claims were checked.
- **Length:** 60 to 250 words.
- **Structure:**

  | Source post | Claim | Still true | Source of the check | Action |
  |---|---|---|---|---|

  Action is `keep` (a record supports it), `cut: no record` (the claim stays out of every redraft), or a task link for a refresh (a record contradicts it).

  Under the table, when any claim is `cut: no record`, a list headed `Cut for no record`: one line per claim, with its post and the records searched. The final message repeats this list.
- **Voice notes:** every post that scored 6 or more has at least one row, redrafted or not; one claim per row; the check source is an id, context field or URL, never the post itself or "general practice".

## 4. Skipped

- **Purpose:** the approver sees what was considered and left out.
- **Length:** 0 to 150 words.
- **Structure:** a list of post and format pairs with the reason. A requested format with no redraft is listed here with a reason a reader can check.
- **Voice notes:** leave the section out when nothing was skipped.

## Open decisions

- **Purpose:** what a person has to choose before the batch is final.
- **Length:** 0 to 150 words.
- **Structure:** a numbered list, one decision per line, each with the recommended answer.
- **Voice notes:** leave the section out when nothing is open. Never pad it.
