---
name: team-reference
description: "When the person wants the team reference kept: people and roles, who reviews what, tools and URLs, channels, connected adapters and scheduled jobs, in one page that stays current. Also use when they say 'team reference', 'who reviews what', 'who owns this', 'update the team page', 'list our tools and links', 'who approves blog posts', or, casually, 'add Tomas to the team page'. For onboarding a new person with it, see teammate-onboarding."
metadata:
  artemis-inputs: "change to make (person, tool, URL, reviewer), or 'refresh'"
  artemis-reads: "voice"
  artemis-pulls: "decisions, vendors, tasks, rubrics, team reference"
  artemis-writes: "artifact, task"
  artemis-adapters: "none"
  artemis-output-type: "team-reference"
  artemis-public: "false"
  artemis-decision: "none"
---

# Team reference

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

The team reference is one artifact that answers "who do I ask, who reviews this, where is it". It holds people and roles, reviewers by output type, tools and links, channels, connected adapters and scheduled jobs. It is kept current by small edits, and it marks any row nobody has confirmed in 90 days.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `brandVoice`, `wordsToAvoid`.
2. **Lists.** `list_artifacts(limit: 100)` for the one existing reference (list rows carry no tags: match the title "Team reference" or `skill_used` `artemis:team-reference`, then read it with `get_artifact`) and the vendor tracker (`artemis:vendor-tracker`) for tool owners, and `list_artifacts(type: "rubric", limit: 100)` for the output types that have rubrics; `list_decisions(since)` for the last 90 days, whose answerers show who actually reviews what; `list_tasks` for assignees.
3. **Adapters.** None. Every row comes from the person, from Quiver records, or from both. The connected adapters and scheduled jobs are read from what the workspace's integrations configuration and the performance log show; if neither is readable, list them as "ask the workspace owner" rather than guessing.
4. **Memory.** `recall(query: <the task>, scope: "me")` and `recall(query: <the task>, scope: "workspace")` when the memory tools exist.
5. **Rubric.** `get_rubric(output_type: "team-reference")`; else offer `references/team-reference-rubric.md` (conventions, section 5).
6. **Questions.** For an add or change: the fields not given, asked in one message. For a refresh: none; infer reviewers from decisions and show them as "inferred" for the person to confirm. Confirm rather than re-ask anything already in the reference.

## Method

Load `references/method.md` for the row formats, the reviewer inference and the stale rule.

0. **A plain question ("who approves blog posts")** changes nothing: call `get_context`, read the reference, and answer in two or three lines: the name, then "stated" or "inferred" in those words and its last confirmed date or "not confirmed" ("<name>, stated in the team reference, last confirmed <date>"). Stop there.
1. **Find the reference.** The one artifact from intake step 2. If none exists, create it from the template with the first rows the person gives. If two exist, stop and ask which to keep.
2. **Apply the change.** Edit only the named rows. Set `last confirmed` to the run date on a row the person states or confirms. Never set it on an inferred row.
3. **Infer reviewers.** For each output type with decisions in the last 90 days, the people who answered them and how often. Show "inferred" beside the name. A person who answered at least 80% of the type's decisions, with at least three decisions, is the inferred primary reviewer.
4. **Check tools and links.** Each tool row has a name, purpose, owner, link and access note. Owners from the vendor register where the tool is in it. Leave a link blank rather than guess one.
5. **Mark stale rows.** In the people, reviewers and tools tables, every row without a `last confirmed` date in the last 90 days is stale. That includes a row whose date is older than 90 days, blank, "n/a" or "not confirmed", and every inferred row, since an inferred row never gets a date. Rows this run added from Quiver records count too. The adapters and jobs tables have no last confirmed column, so their rows are never stale, even when the same tool has a stale row in the tools table. A person row marked "left" is not stale and gets no confirm task; the rows that person owned get their tasks assigned to the workspace owner. Mark each stale row "stale" and give it its own line under gaps.
6. **Tasks: exactly one open task per stale row.** First check `list_tasks` for an open task that already confirms the same row. If one exists, reuse it and count it; don't create another. Otherwise `create_task` to the row's owner: "Confirm the team reference row for <item>", priority low. A row with no owner, or whose owner is marked "left", gets its task assigned to the workspace owner. Never merge two rows into one task, even when they share an owner or a topic, and never have two open tasks for one row. Before saving, count: stale rows must equal open tasks for them, new or existing. If the numbers differ, find the row without a task, or the extra task, and fix it.
7. **Score, save.** Fill `references/team-reference-template.md`, score against the rubric, `update_artifact` on the reference (or `save_artifact` the first time).

## Output

- **Deliverable.** Follows `references/team-reference-template.md`, every section in order and within its word range. Match the specificity of `references/example-alderglass.md`, not its lengths, tools or names.
- **Becomes.** One artifact, kept current: `save_artifact(type: "other", title: "Team reference", skill_used: "artemis:team-reference", tags: ["artemis", "team-reference"])` the first time; `update_artifact` every time after.
- **Score.** Against the rubric, routed by conventions section 6. This skill raises no decision of its own. Only when the redraft still scores below the low line does it raise one `answer` decision with the score and the biggest reason.
- **Ends with.** The artifact link, the rows changed, the rows inferred and unconfirmed, the stale rows with their tasks (one open task per row, new or reused, and the two counts), the score.

## Pitfalls

- Putting credentials, passwords or tokens in the reference. Access notes say where access is granted, not how to log in.
- Treating an inferred reviewer as confirmed, or leaving an inferred row out of the stale list.
- One task for two stale rows. Each stale row gets its own task.
- Guessing a URL.
- Leaving a person's row after they leave. Mark it "left" with the date and reassign their rows' tasks.
- Two references. Keep one.
- Listing every tool in the company. This is the marketing team's reference.

## Related

- `artemis:teammate-onboarding`: reads this reference to build a new person's path.
- `artemis:vendor-tracker`: the source for tool and agency owners.
- `artemis:team-plan`: roles and coverage by pillar.
- `artemis:rubric`: where reviewers' rubrics are edited.
- `artemis:decisions`: where answers show who reviews what.
