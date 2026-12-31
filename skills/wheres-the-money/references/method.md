# Method detail

## Ranking order

Rank patterns by these lines, in order. The first line that separates two patterns decides; record which.

1. Named paying customers with a stated reason to buy (a customer story or call that says why they pay).
2. Public spend or contract figures in the pattern.
3. Compliance or isolation signals: a signed data or health agreement, self-hosting for data isolation, an audit requirement.
4. Row count.

Then apply one demotion: move a pattern down one place when two or more sources show buyers moving vendors mainly to cut cost. Say so in the rank's reason.

A pattern whose product fit is `blocked` in the builds keeps its rank, and the block goes into "What the product lacks" for every option that targets it.

## Differentiator verdicts

| Verdict | Means |
|---|---|
| `holds` | At least one source names the claim as a reason to choose, and no competitor in the harvest or the competitor list offers the same |
| `parity` | Sources show competitors offer the same |
| `fails` | Sources show competitors offer it and buyers don't cite it, or the builds contradict it |
| `unproven` | No source either way |

Quote the evidence for each verdict with its link. One row, one verdict word. When the evidence treats two parts of a claim differently ("from the dashboard or API"), give each part its own row and its own verdict.

## Option fields

| Field | Holds |
|---|---|
| Option | The offer in one line |
| Who pays | The buyer, by pattern and example rows |
| Deal size | A figure with its source, or `no source` |
| Time to first dollar | Judgment, with what it assumes |
| What the product lacks | From buyer asks, builds and the rollup of the use-case-journeys report on this harvest when there is one, citing its gap IDs |
| 30-day test | One action a person can take in 30 days that a buyer can answer (a priced proposal, a reply to a quote) |
| Kills it | The result that ends the option |

Options that don't survive the evidence go in one bullet each under the heading "Doesn't survive", with the reason.

## Labelling rule

**What needs a label.** Every claim: any line that says something about the market, a buyer, a competitor, the product, the evidence or what to do. Each claim is its own bullet (or numbered item) and starts with exactly one label, after the bold word on a Use or Don't line.

| The line | Write it as |
|---|---|
| One sentence a reader can confirm in full by opening the link: a fact, a quote, a count of rows, or what a named source does not mention | `Sourced: <one sentence> (<link>)`. The link ends the bullet |
| Everything else: a reading, a verdict, a rank, what to do (lead with, test, target, fix), a conflict to check, and that no source exists for something | `Judgment: <reading>`. It may name the facts it rests on, with their links, and is still one label |
| A fact and your reading of it | two bullets, `Sourced:` then `Judgment:`; or one `Judgment:` bullet that names the fact |
| You can't tell which it is | `Judgment:` |
| A Don't line | always `Judgment:`, with the reason's link in parentheses |
| A table row | one label in its Basis cell: `Sourced:` with every link written out (never "the links in this row") and nothing but links, or `Judgment:` when nothing in the row has a source. Columns that are always your reading say `(Judgment)` in the header, so the Basis cell never carries a second label |
| An Open decisions item | `Judgment: <question> Recommend <answer>, because <reason>.` |
| Coverage and score, in the final message | `Sourced: Coverage: <what was read, with each id>` and `Judgment: Score: <each dimension and the total>` |

**What has no label, because it states no claim.** Headings, table header rows, the title block (names, ids and dates only), Read lines (section links only), the final message's `Using:`, `Artifact:`, `Tasks:` and Decisions lines, and an unattended run's `Assumed:` lines, which go in the final message and Open decisions and say only how the request was read. A heading names its section and never a finding. No line of text introduces a list or a table: "Doesn't survive" and "The strongest case against option 1" are headings with labelled bullets under them.

**What a link is.** Something a reader can open: a URL, or a Quiver reference with its id, such as `art_uch_1 row 3`, `art_uch_1 §4 Who pays`, `art_ucb_1 build 02`, `research r_6` or `context.keyDifferentiators`. A row number, a section name or "the builds" with no id is not a link. Every piece of evidence in the Differentiators table, for and against, carries its own link.

## Readout per team

| Team | Gets | Must not |
|---|---|---|
| Engineering | Product problems from the builds, the gaps every option needs | Read options as a roadmap |
| Product | Buyer asks with counts, fit by pattern, the differentiator verdicts | Treat a judgment line as a requirement |
| Sales or BD | Named paying customers by pattern as a target list, the options with deal sizes and sources, what can't be sold yet | Quote a price or a capability the product lacks |
| Marketing | The message the evidence supports, the claims that failed or are unproven | Lead with a claim whose verdict is not `holds` |

## Final message

Printed in the session, never saved in the artifact. These lines in this order, and nothing else; a line with nothing to say is left out. One bullet per finding, check and assumption. When the person asked for something the evidence can't give, a `Judgment: Check:` bullet says so first.

```
Using: harvest <artifact id>, builds <artifact id or not built>, journeys <artifact ids or not mapped>, product <name>.
Artifact: <title> (<url>)

- <two to four bullets copied from section 1, each with its label and link>
- Judgment: Verdicts: <every claim tested, with its verdict> (§4 Differentiators, this artifact)
- Judgment: Check: <a conflict between two sources, or a claim, memory or request the evidence does not support, and why> (<links>)
- Assumed: <how the request was read>
- Sourced: Coverage: <what was read, with each id; what could not be read>
- Judgment: Score: <each dimension, the total, sure yes, sure no, shape, which rubric>

Tasks: <id and title of each>
<the Decisions block>
```
