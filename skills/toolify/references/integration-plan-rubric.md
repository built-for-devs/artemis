---
output_type: integration-plan
audience: any
shipped: true
high: 8
low: 5
---

# Integration plan rubric

Shipped default. A workspace saves this with `/artemis:rubric` and edits it from there. The saved copy in Quiver wins over this file.

Score each dimension 0 to 5 from the plan alone. Add up the total. For routing, the score out of 10 is `total / max * 10`, compared against `high` and `low` above. Then write the shape paragraph.

## Dimensions

### 1. Grounded in official docs
**What's scored:** whether the auth pattern, SDK and calls come from the vendor's current docs.

**Score guide:**
- 0 = no doc cited; an invented auth header or endpoint
- 2 = a doc cited, but the SDK version not pinned
- 4 = quickstart cited with date, SDK version pinned, pattern matches the doc
- 5 = as 4, plus a saved recipe reused or saved for the next run

**Maps to:** Cross-cutting.

### 2. Security
**What's scored:** secrets, webhook verification and env var sensitivity.

**Score guide:**
- 0 = a secret value in a committed file or the report, or a webhook without signature verification
- 2 = secrets kept out of git, but a server secret marked non-sensitive
- 4 = webhooks verified with the vendor's method, only `NEXT_PUBLIC_*` non-sensitive, `.env` files gitignored
- 5 = as 4, plus signed URLs with explicit expiry and the gitignore checked, not assumed

**Maps to:** Cross-cutting.

### 3. Scope discipline
**What's scored:** plumbing, one tool, nothing more.

**Score guide:**
- 0 = several tools at once, or business logic written into the wrapper
- 2 = one tool, but files outside the stack's layout
- 4 = one tool, files where the stack expects them, header comment on each
- 5 = as 4, plus an example route that shows the wrapper and nothing else

**Maps to:** Cross-cutting.

### 4. Verification
**What's scored:** whether the person can prove it works.

**Score guide:**
- 0 = no smoke test
- 2 = a command with no expected output
- 4 = a command, the expected shape, and the result when run
- 5 = as 4, plus failure modes named (wrong key, wrong environment)

**Maps to:** Cross-cutting.

### 5. Handoff
**What's scored:** whether review and the remaining manual steps are clear.

**Score guide:**
- 0 = files written with no list
- 2 = files listed, manual steps missing
- 4 = files table, env var names, manual steps checklist, PR decision with the payload shown
- 5 = as 4, plus a marketing tool gets the adapter offer from `adapters/_template/`

**Maps to:** Cross-cutting.

## Total

5 dimensions, 25 points.

## Sure yes

Any one of these present means the output is good enough to move on whatever the total:

- Doc-cited pattern with a pinned SDK, verified webhooks, names-only env vars, a smoke test with its result, and a PR decision with every file shown.

## Sure no

Any one of these present means the output is an automatic low:

- A secret value anywhere in the plan, the artifact or a committed file.
- A webhook handler that skips signature verification.
- Code pushed or a pull request opened before the decision was answered yes.

## Shape

Write two to four sentences naming where the strengths and the gaps cluster (for example, "strong on security, weak on verification"), and which one dimension to fix first.
