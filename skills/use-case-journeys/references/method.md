# Method detail

## Stages, severity and ranking

The seven stages (Discovery, First Impression, Onboarding Setup, First Value, Adoption, Expansion, Advocacy), their start and stop events, the severity scale (Blocker 3, Slow 2, Rough 1) and the ranking rule are in `journey-audit`'s `references/method.md`. This skill uses them as written there and words each stop event for the pattern's job:

| Stage | Generic stop event, from journey-audit | Worded for a pattern (example: billing events into a ledger) |
|---|---|---|
| First Value | The first real outcome for the audience | 500 signed test events land in the ledger table, each verified |
| Adoption | A second task done in a project shaped like a real one | The handler runs in the team's deploy with the secret in the environment, and a forced retry writes each event once |

A milestone is set before the grid is filled and does not move after the evidence is read.

## Product and pattern matching

`wheres-the-money` uses these rules too.

- **The product** is what a developer signs up for: one signup, one set of docs. Its name is the one in `positioningStatement`, or the one the earlier reports' titles use. A named part of it is the same product: "Rillway delivery" and "Rillway replay" are Rillway, and are weighed on the Product fit lines. Two things with separate signups are two products, each with its own report and its own gap series, also when they share a harvest. One run maps one product.
- **The product slug** is that name in lowercase with hyphens (`rillway`). Titles use the name; decisions and tasks use the slug.
- **Same pattern** means the same pattern name. When a later harvest reworded the name, it is the pattern that holds the same rows, by their Key column: open the other harvest, named in the artifact's title block, to compare them. `P<n>` and `#N` are local to one harvest and never match across two.
- **Which artifact.** The one the person names; else the newest on the product made from this harvest (its title block names it); else the newest on the product, used only for patterns that match by the rule above. Say in Coverage when an artifact is from another harvest.

## Surfaces

Every need sits on one surface. Check each live where the session can.

| Surface | Developer needs, for example | Coding agent needs, for example | Live check |
|---|---|---|---|
| Website | A page that names the job; pricing; a path to docs | A public page it can fetch and read without JavaScript | Fetch the home page and the page for the job; note redirects and an app shell with no text |
| Docs | A guide for the job; reference; limits; errors; changelog | Pages as markdown, an `llms.txt`, examples it can copy | Fetch `/llms.txt` and one page with `.md` appended; record what came back |
| Console or dashboard | Keys, projects, usage, logs, team invites | Nothing that only a person can click through, beyond creating the first key | Read with a test account the team owns, else from the docs; never a customer's account |
| CLI | Install, auth, the job's commands | Output it can parse (`--json`), documented exit codes, a token for unattended runs, its own skill or rules file | Fetch the install target and the release page; run `--help` when the session has a shell |
| SDKs and integrations | A package per stack the audience uses; framework guides | Typed errors it can act on; examples in the frameworks the rows use | Read the package registry page and the framework guide |
| MCP | A server for the job, install steps | Install and sign-in without a browser, safe tool scopes, tool output it can read | Request the endpoint with no credentials and record the answer (401 with a sign-in method, 404, or a page) |
| Support | Where to ask, where to report, status, changelog | A machine-readable changelog or status feed | Fetch the status and changelog pages |

## Statuses and evidence

| Status | Means | Evidence it needs |
|---|---|---|
| `exists` | Works today for this pattern | A build that used it, or a live check that shows it |
| `partial` | Works with a gap: one engine, one stack, staging only, a workaround no page documents | The build or check that shows both what works and the gap |
| `missing` | Not there | The check that looked for it, or the build that needed it |
| `unverified` | Could not be checked | What blocked the check ("needs a test account", "no fetch tool in this session", "not built") |

- Evidence is a build (`B01`), a gap ID (`G4`) or an evidence key (`E5`). A need may carry more than one.
- Where sources disagree, a build wins over a live check, a live check over the docs, and the docs over the harvest. Say which lost: `[partial] (B02; docs say it works, E4)`.
- A docs page alone shows that a page exists, not that the feature works. With no build or live check, the need is `unverified` unless the page itself is the need.
- Without builds, needs at First Value and Adoption that only running code could show are `unverified (not built)`.

## Starting points

A starting point is what a team ran or did before it chose the vendor in its source. Typical states, an open list:

- Ran their own infrastructure (servers, browsers, queues, a grid)
- Switching from another vendor
- Bringing existing scripts or code
- Nothing built, no capacity to build
- Must keep data in-house
- Manual work done by people
- A local tool on one machine

**Research each row in this order**, and stop when one step states it:

1. The full source: the whole customer story, talk or post, not the harvest's excerpt.
2. Other public sources about the same team: a second story, a talk, an engineering blog post, a launch post.
3. The company's own site: about, engineering blog, careers pages that name the stack.
4. For a repository: the first commits (`git log --reverse`, or the commits API on the oldest page), the first README, and the creation date. A vendor present in the first commit means the project started on it.
5. The founding date and team size, from the company's site or a public profile page. A team founded after the vendor launched, with a handful of people, is a basis for "nothing built".

**Label each row's entry:**

- **Sourced.** A source states it. Give the quote and the link.
- **Likely: `<state>`; `<basis>`.** Inferred from the research. The basis is one clause naming what was found: "Likely: nothing built; founded the year the vendor launched, three people, vendor in the first commit".
- **Unsure.** Only when every step above gives nothing. Name what was checked: "Unsure; story has no before, site has no engineering pages, no repository".

Never write "not stated" or a bare "unknown". Never take the starting point from the vendor the team chose: a story on vendor A's site says the team uses vendor A, not what it ran before. One row has one primary starting point; a secondary state goes in parentheses and is not counted twice. Per pattern, list each starting point with its count and its rows; the counts add up to the pattern's row count.

## Scenario test

The scenario names all of these, from the lead row and its one or two supporting rows: who does the work (a role, never a person's name), which sites or systems, what files or records move, the volume and the cadence, today's stack, who waits on the result, and the constraint. Use the source's own pain wording.

Test: could this scenario stand in for another pattern's map? When it could, it is too vague. Pick a richer lead row or add the missing facets.

## Thought test

- **Paste test.** A thought that could be pasted into another map unchanged is too vague. Name this scenario's system, file, volume or constraint.
- **Their words.** Use the pain wording from the source, in first person.
- **Asks are the docs' questions.** Each ask is a question a page, a console screen or a support answer must settle. When no surface answers it, that is a `missing` need.
- **First Value and Adoption see the walls.** They name the walls the builds hit, with the build. Without builds, they name the walls the rows' pain describes.
- **Starting points change the voice.** A team switching vendors asks what changes besides the endpoint; a team with nothing built asks what its coding agent needs to write the first job.

## Severity from builds

| Build friction severity (`use-case-builds`) | Map severity |
|---|---|
| `blocked` | Blocker, or Slow when a public page documents the workaround |
| `slowed` | Slow |
| `annoyed` | Rough, or Slow when the log shows more than two minutes lost, as `journey-audit` defines Slow |
| `works` | no friction entry |

Without builds, apply `journey-audit`'s definitions to the evidence: a `missing` need on the path to the stage's milestone with no public workaround is a Blocker. A safety or data-handling risk with no time cost is Rough with a risk note.

## Rollup

- **Group by cause.** Friction with the same cause across maps is one gap. The stage is the earliest stage any map places it in; the severity is the worst any pattern meets; the patterns are every map that cites it, or "all" when it is in the shared baseline. "All" means every pattern this report maps, so a report on some patterns says nothing about the others.
- **Rank** with `journey-audit`'s ranking rule: severity points descending, then stage order ascending, then minutes lost descending, summed from the builds' friction logs. When no build logged minutes for either gap, the gap that blocks more patterns ranks first, then the gap found first.
- **Give the IDs** once the table is final (Gap IDs, below), and cite them in every map.
- **Top ten as fixes.** For each of the first ten: the fix as an imperative, what it unblocks (patterns and the job), the cost seen (from builds, or "not built"), and the owner.
- **Owner** is a suggestion: docs, product, CLI, MCP, SDKs, website, console or support. Two owners are fine when the fix spans them.
- **Where the coding agent lane breaks first.** From the coding agent column of every map: the first three to five walls, in rank order, and what works today.

## Gap IDs

A gap's ID says which gap it is; the Rank column says where it stands today. Decisions, tasks, research entries and `wheres-the-money` cite the ID, so it never moves.

- **One series per product**, across every `Use case journeys:` report on it, whatever the date, harvest or patterns mapped. Read the gap table and the Closed gaps table of each before giving a number.
- **The first report** numbers its gaps by rank: rank 1 is `G1`.
- **Every other run** matches each gap to the earlier reports by cause and surface, not by wording. A match keeps its ID. A new gap gets the next number above the highest any report has used. When a match is unsure, keep the known ID and say so in Coverage.
- **A closed gap** is one whose cause new evidence shows fixed. It moves from the gap table to Closed gaps, with its ID, cause, surface and Last decision (the ID of the newest decision on the gap when it closed, or `none`), and an in-place update keeps the closed rows already there. Its number is never given to another gap, and a gap that returns with the same cause and surface gets its ID back: it is listed in the gap table again, and its closed row stays as it was. A gap in both tables of one report is open. When it closes again, update the row. A gap that only touches patterns this run did not map is not closed: leave it out of the table and say in Coverage that those patterns were not mapped.

Example: a rerun finds a new Blocker and G2 drops to rank 3. The new gap is `G8` at rank 1, and G2 is still `G2`.

## Asking about a gap

Before raising a decision for a top fix, look for what was already asked, in this order, and stop at the first that applies.

| Found for this product and gap | Do |
|---|---|
| An open task (`list_tasks`) whose description starts `Gap: <product slug>/<gap id>`, or one the team wrote for the same fix on the same surface | Name the task in the rollup. No decision |
| A `pending` decision, or an `answered` one that is not a no, whatever its harvest | No new decision. A pending one goes in the Decisions block as Quiver holds it |
| The newest decision is from this harvest, and it `failed`, or the gap has come back and this decision is the Last decision in its newest Closed gaps row | Raise it again, with `:after-<that decision's id>` added to the key. After a failure, the new question names the earlier error, so the person can say no when it would only fail again |
| The newest decision is `done` or answered no, and from this harvest | No new decision: a no, or a yes already carried out, holds until there is a new harvest. Coverage says which |
| None, or the newest is `done`, `failed` or answered no, and from an older harvest | Raise it |

Find decisions with `list_decisions(limit: 200)`, `list_decisions(status: "pending", limit: 200)` and `list_decisions(status: "answered", limit: 200)`, and match `action.params` on `product` and `gap_id`. When the fix has changed since the decision found, say so in Coverage.

The key is `use-case-journeys:<product slug>:<harvest artifact id>:<gap id>`. A create that returns `created: false` raised nothing: treat the decision it returned by its `status`, as in the table.

## Worked example of a need line

`CLI: replay one endpoint [missing] (G5; B03 got "unknown flag: --endpoint"; E3 shows the API parameter)`

Surface first, the need, the status in brackets, then the evidence: the gap, the build and what it saw, and the source that disagrees.
