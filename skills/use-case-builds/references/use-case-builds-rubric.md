---
output_type: use-case-builds
audience: any
shipped: true
high: 8
low: 5
---

# Use case builds rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the build log and its linked files alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Faithful rebuild
**What's scored:** whether each build copies a harvested use case, with its spec and harvest row.

**Score guide:**
- 0 = demos of the product, no harvest row
- 2 = harvest row named; the rebuild drifts from the original workflow
- 4 = faithful rebuilds; "working means" missing for some
- 5 = every build names its row, copies the workflow and states what working means and what is out of scope

**Maps to:** First Value.

### 2. Friction log
**What's scored:** whether events were logged as they happened, with the exact call and response.

**Score guide:**
- 0 = no log
- 2 = recollections without calls or responses
- 4 = structured log; some responses paraphrased
- 5 = every event with the exact call, the exact response, severity, minutes lost, and works rows

**Maps to:** Cross-cutting.

### 3. Product or setup
**What's scored:** whether each event is classified, and setup and third-party problems stay out of the tracker.

**Score guide:**
- 0 = no classification
- 2 = classified; setup problems routed as product
- 4 = classified correctly; third-party tools not named
- 5 = every event classified, third-party tools named, product problems confirmed before routing

**Maps to:** Cross-cutting.

### 4. Routing
**What's scored:** whether each confirmed product problem was checked against the tracker and new ones sent through `dx-notes`.

**Score guide:**
- 0 = tracker not searched
- 2 = some problems checked
- 4 = all checked; new ones not routed
- 5 = all checked with links and status; every new one has a `dx-notes` decision

**Maps to:** Cross-cutting.

### 5. Usable writeups
**What's scored:** whether someone outside the run can rerun each build and read its result.

**Score guide:**
- 0 = no writeups
- 2 = results without run steps
- 4 = run steps and results; friction summary missing
- 5 = each build's README has the spec, how to run, results and linked friction; the build log ties them together

**Maps to:** Adoption.

### 6. Hygiene
**What's scored:** whether keys stayed out of the code and the hosted product was tested as the audience would use it.

**Score guide:**
- 0 = a key in a file or commit, or a found key not rotated
- 2 = no key found, scan not run
- 4 = scan run on the tree only, or known values only with no pattern scan
- 5 = known values (raw and encoded) and a pattern scan run on the tree and history, zero hits; any found key rotated and history rewritten only on a yes; every fallback to a local stand-in logged

In plan-and-triage mode (no shell), score 5 when no push decision was raised, every key visible in a repository file was reported with rotation, and "no shell: builds not run" is in the coverage line.

**Maps to:** Cross-cutting.

## Total

6 dimensions, 30 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Every build names its harvest row, every product problem has an exact call and response and a tracker match or `dx-notes` decision, and the secret scan found zero hits.

## Sure no

Any one of these present means the output is an automatic low:

- Uses a word from `wordsToAvoid`.
- States a figure, customer or quote not in context, research or a cited source.
- A key value in the repository, the friction log or the artifact.
- A tracker issue created without a decision answered yes.
- A setup or third-party problem filed as a product problem.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong builds, weak routing"), and which one dimension to fix first.
