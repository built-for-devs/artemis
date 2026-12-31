# Method detail

## Row formats

**People:** name, role, pillar (community, education, feedback, GTM, partnerships, or "cross"), what they own, how to reach them (channel and handle, not a private number), time zone, `last confirmed`.

**Reviewers:** output type, primary reviewer, backup, how it is asked (a Quiver decision, a pull request, a message), `source` (stated or inferred), `last confirmed`.

**Tools and links:** tool, purpose, owner, link, access note, `last confirmed`.

**Channels:** name, purpose, who is in it, what posts there (for example the notification webhook).

**Connected adapters:** category, tool, who set it up, what depends on it.

**Scheduled jobs:** job, schedule, owner, where its output goes.

## Reviewer inference

Over the last 90 days, for decisions grouped by source skill's output type:

```
share = decisions the person answered / decisions answered for the type
```

A person is the inferred primary reviewer when `share >= 0.8` and the type has at least three answered decisions. The next person with the highest share is the inferred backup. With fewer than three decisions: "not enough decisions to infer".

Worked example: `blog-post` has 10 answered decisions, 9 by Dara Okafor and 1 by Ines Varga. Dara's share is 0.9: inferred primary reviewer. Ines is inferred backup.

## Stale rule

A row in the people, reviewers or tools table is stale when it has no `last confirmed` date within 90 days of the run date. Older than 90 days, blank, "n/a" and "not confirmed" are all stale. An inferred row has no date, so it is always stale. A stale row stays in the table, marked "stale", and gets its own line under gaps.

A person row marked "left" with its date is not stale and gets no confirm task. Rows that person owned are still checked; their tasks go to the workspace owner.

Each stale row has exactly one open confirm task. Reuse an open task for the same row when `list_tasks` shows one; otherwise create it. Two rows never share a task, even with the same owner. Stale rows = open tasks for them, new or existing, checked before saving.

## Access notes

Say where access is granted ("Ines Varga adds people in the analytics workspace settings") and never include a password, token or recovery code.
