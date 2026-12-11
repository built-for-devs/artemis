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

Quote the evidence for each verdict with its link.

## Option fields

| Field | Holds |
|---|---|
| Option | The offer in one line |
| Who pays | The buyer, by pattern and example rows |
| Deal size | A figure with its source, or `no source` |
| Time to first dollar | Judgment, with what it assumes |
| What the product lacks | From buyer asks and builds |
| 30-day test | One action a person can take in 30 days that a buyer can answer (a priced proposal, a reply to a quote) |
| Kills it | The result that ends the option |

Options that don't survive the evidence go in one line each under "Doesn't survive", with the reason.

## Labelling rule

Every line in every section starts with `Sourced:` followed by its link, or with `Judgment:`; that includes the short answer, What every option needs first and each Use and Don't line of the readout (a Read line is itself a list of section links). Options under "Doesn't survive" and the strongest case against option 1 are labelled the same way. A table carries a Basis column holding `Sourced:` with the links and, when some cells of that row are judgment, `Judgment:` naming those cells ("Sourced: art_uch_1 rows 9, 10. Judgment: time to first dollar, 30-day test"). That Basis cell is the one place both labels appear together; a sentence never mixes them. An unattended run's assumptions are not analysis: they go in the run summary and Open decisions, each starting `Assumed:`, with no other label.

One line carries one label. When a sentence holds a sourced fact and your own reading of it, write two lines: `Sourced: <fact> (<link>)`, then `Judgment: <reading>`. This holds in the readout, where Use and Don't may have several lines, and in Open decisions, whose recommendations start with `Judgment:`. A line about our own verdicts links the section (`§4 Differentiators, this artifact`). A line with no link is `Judgment:`.

A link is something a reader can open: a URL, or a Quiver reference with its id, such as `art_uch_1 row 3`, `art_uch_1 §4 Who pays`, `art_ucb_1 build 02`, `research r_6` or `context.keyDifferentiators`. A row number, a section name or "the builds" with no id is not a link. Every piece of evidence in the Differentiators table, for and against, carries its own link.

## Readout per team

| Team | Gets | Must not |
|---|---|---|
| Engineering | Product problems from the builds, the gaps every option needs | Read options as a roadmap |
| Product | Buyer asks with counts, fit by pattern, the differentiator verdicts | Treat a judgment line as a requirement |
| Sales or BD | Named paying customers by pattern as a target list, the options with deal sizes and sources, what can't be sold yet | Quote a price or a capability the product lacks |
| Marketing | The message the evidence supports, the claims that failed or are unproven | Lead with a claim whose verdict is not `holds` |
