<p align="center">
  <img src=".claude-plugin/icon.png" alt="Artemis" width="96" height="96">
</p>

<h1 align="center">Artemis</h1>

<p align="center">
  Developer marketing that runs on your team's real positioning, scores its own work, and asks before anything goes out.
</p>

<p align="center">
  <a href="docs/SKILLS.md">170 skills</a> ·
  <a href="docs/ADAPTERS.md">45 adapters</a> ·
  <a href="https://github.com/tessak22/artemis-agent">The agent</a> ·
  <a href="LICENSE">MIT</a>
</p>

---

Artemis is a Claude plugin for developer marketing and DevRel. It connects Claude to your [Quiver](https://quivergtm.dev) workspace, where your positioning, audiences, voice, research and past results live, and gives it 170 skills for the work: positioning memos, launch kits, docs audits, changelogs, comparison pages, community programs, sales kits, weekly reports, AI visibility tracking and more.

Three rules hold for every skill:

- **Quiver first.** Every run starts from your workspace's context, not from a blank prompt or a guess. The plugin stores nothing itself.
- **Every output is scored.** Each deliverable is scored against a rubric your team owns. A weak draft gets one redraft, then goes to a person with the score and the reason.
- **Nothing goes out without a yes.** Posts, emails, pull requests and outreach become decisions. They happen only after a person answers yes, in the session or on Quiver's Decisions page.

It works in Claude chat, Cowork and Claude Code. The [Artemis agent](https://github.com/tessak22/artemis-agent) runs the same skills on a schedule or on deploy events and carries out the decisions your team answers.

## Quick start

**1. Install the plugin.**

In Claude Code 2.1.275 or later:

```
/plugin install artemis --marketplace tessak22/artemis
```

On older versions, add the marketplace first:

```
/plugin marketplace add tessak22/artemis
/plugin install artemis@artemis
```

In Claude chat or Cowork, add `https://github.com/tessak22/artemis` as a plugin marketplace in the plugin settings, then install `artemis`.

**2. Connect Quiver.**

The plugin brings its own connector, `https://www.quivergtm.dev/api/mcp`. You sign in with your Quiver account and pick your workspace, and every write is credited to you.

- **Claude chat and Cowork:** open the plugin's Connectors tab and connect `quiver`.
- **Claude Code:** run `/mcp`, choose `quiver`, and sign in.

To use your workspace's own URL instead, add `https://<your-workspace>.quivergtm.dev/api/mcp` as a custom connector named `quiver` (claude.ai: Settings → Connectors → Add custom connector; Claude Code: `claude mcp add --transport http quiver <url>`, then `/mcp`).

**3. Run onboarding.**

```
/artemis:onboarding
```

It checks the connection, drafts your context from your website if the workspace is empty, sets up your audiences, writes your voice from posts you love and posts you'd never publish, saves your first rubrics, maps the tools you've connected, and turns on decision notifications for Slack or email.

From then on, when a Cowork or Claude Code session starts, a hook asks Claude to run the brief: what's due, decisions waiting for you, artifacts in review, context proposals, and what the agent did last. In chat, where hooks don't run, type `/artemis:brief`.

## What a run looks like

Ask in plain words ("draft a launch post for the new webhooks retry API for platform engineers") or name the skill (`/artemis:content-draft`). Every skill follows the same path:

1. **Reads Quiver.** Only the context fields and lists the skill declares: positioning, the audience, voice, proof points, research, competitors.
2. **Asks only what Quiver doesn't answer**, and confirms what it already knows in one line instead of asking again.
3. **Follows its method** and fills its template, section by section.
4. **Scores the draft** against your rubric for that output type, with the sure-yes and sure-no lines and a short paragraph on where the strengths and gaps cluster.
5. **Saves the result to Quiver** as an artifact, content item, research entry or context proposal.
6. **Ends with one decision.** For example: "Publish 'Retries you can see' to the blog as drafted? Recommend yes. Scored 8.6/10. Every claim traces to proofPoints."

Answer the decision in the session (`/artemis:decisions`, then "yes to 1 and 3") or on Quiver's Decisions page. A yes is carried out by the skill named in the decision, then the decision is closed with a link to what it produced.

## Skills

The full catalog, generated from each skill's frontmatter, is in **[docs/SKILLS.md](docs/SKILLS.md)**. Highlights by area:

| Area | Skills |
|---|---|
| Platform | `onboarding`, `brief`, `decisions`, `rubric`, `memory`, `context-health`, `context-proposal` |
| Know the developer | `research-ingest`, `interview-guide`, `jtbd-workshop`, `listening`, `signal-mining`, `win-loss`, `feedback-capture` |
| Positioning and messaging | `positioning-memo`, `messaging-doc`, `audiences`, `battlecards`, `brand-guidelines` |
| Developer experience | `journey-audit`, `docs-audit`, `readme-writer`, `changelog`, `api-docs`, `code-examples`, `agent-readiness` |
| Awareness and demand | `content-strategy`, `content-draft`, `launch`, `distribution`, `newsletter`, `ai-visibility`, `seo-audit` |
| Community | `community-health`, `ambassador-program`, `office-hours`, `beta-program`, `hackathon`, `oss-program` |
| Activation and conversion | `tracking-plan`, `signup-cro`, `onboarding-cro`, `lifecycle-email`, `prospect-scan`, `pql` |
| Revenue | `sales-kit`, `case-study`, `outreach`, `rfp-answers`, `expansion-plays`, `churn-watch` |
| Partnerships | `co-marketing`, `integrations-marketing`, `marketplace-listings`, `partner-program` |
| Measurement and ops | `strategy`, `daily-review`, `weekly-report`, `marketing-audit`, `leadership-report`, `experiments` |

Each skill is a folder:

```
skills/content-draft/
  SKILL.md                         intake, method, output, pitfalls, related
  references/
    method.md                      framework detail, loaded when needed
    content-draft-template.md      the deliverable, section by section
    content-draft-rubric.md        the shipped rubric (shipped: true)
    example-<company>.md           one finished deliverable
  evals/
    evals.json                     prompts and plain-English assertions
```

## Adapters

Skills ask for a category of tool (`crm`, `analytics`, `social`, `repo`), never a specific product. The adapter for the tool your workspace connected does the work, and every adapter in a category implements the same operations. Field mappings live in your Quiver workspace, set by `/artemis:onboarding`.

| Category | Tools |
|---|---|
| CRM | Attio, HubSpot, Airtable, Folk, Notion |
| Tracker | Linear, GitHub Issues, Jira |
| Analytics | PostHog, GA4, Plausible |
| Search console | Google Search Console |
| AI visibility | Artemis's own runner, Magister |
| Listening | MentionDrop, Common Room, Treg |
| Community | Discord, Discourse, Slack |
| Support | Zendesk, Intercom, Plain |
| Email | Resend, Loops, Customer.io |
| Social | LinkedIn, X, Typefully, Buffer |
| Publish | GitHub, Quiver content, Webflow |
| Browser | Browserbase, Playwright |
| Enrichment | GitHub, Treg |
| Meetings | Granola, Fireflies, Gong |
| Repo | GitHub, GitLab |
| Data | Treg, Magister |

Operations per category are in **[docs/ADAPTERS.md](docs/ADAPTERS.md)**. A skill whose tool isn't connected stops at the step that needs it and says what would unlock it; it never guesses numbers.

[Treg](https://treg.to) is optional: one account in front of the paid data some skills use (SERP, keyword volume and difficulty, backlinks, Google AI Overviews and AI Mode, social follower data, enrichment, scraping). Connect it at `https://treg.to/mcp/`.

## Decisions, rubrics and memory

- **Decisions** come in four types: `yes_no` (publish, send, file), `pick_one` (choose between options), `answer` (a question only a person can answer) and `yes_with_changes` (approve with edits, which sends the draft back for a redraft).
- **Rubrics** score each dimension 0 to 5 and route on the total out of 10: at or above the high line the run proceeds, below the low line it redrafts once, and anything in between, or anything public, goes to a person. Every skill ships a rubric; `/artemis:rubric` saves it to your workspace so you can edit it.
- **Memory** holds how to work with each person ("shorter intros", "no posts on Fridays"), never marketing truth. A change to positioning or an audience is a context proposal that a person approves in Quiver.

The rules behind all of this are in [`skills/conventions/SKILL.md`](skills/conventions/SKILL.md), which every skill loads first.

## Quiver Hosted and self-hosted Quiver

Artemis is built for Quiver Hosted. Decisions, memory, rubrics, run state, metric snapshots, AI visibility history and per-user sign-in are Quiver Hosted features. With a self-hosted Quiver, the skills that read context and save artifacts work; decisions appear as a Decisions block at the end of each artifact, memory is skipped, rubrics come from the copy shipped with each skill, and the agent does not run.

## The agent

[artemis-agent](https://github.com/tessak22/artemis-agent) runs these skills unattended on your own host (local, Vercel, Netlify or Railway) with your own model keys: scheduled jobs such as `daily-review`, `weekly-report` and `ai-visibility`, a deploy webhook that runs `change-pipeline`, and carry-out for decisions answered in Quiver. It reads its skills from this repo, so there is one copy of each.

## Writing your own skills and adapters

Your company's own skills (a CRM importer with your fields, your SDK reference, named author voices) belong in your own plugin. Copy [`skills/_template/`](skills/_template/README.md) or [`adapters/_template/`](adapters/_template/README.md) and follow the README in each. Contributions to this repo are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

```
npm install
npm test            # structural checks plus catalog freshness
npm run catalog     # regenerate docs/SKILLS.md and docs/ADAPTERS.md
npm run validate    # claude plugin validate .
```

Skill evals run through the agent repo: `artemis eval <skill>` with a model key, or the Claude Code harness in `scripts/claude-code-eval/` with your Claude Code login.

```
.claude-plugin/    plugin and marketplace manifests, icon
connectors/        the Quiver connector
hooks/             the session-start hook
skills/            170 skills, conventions, and _template
adapters/          45 adapters and _template
docs/              generated skill and adapter catalogs
scripts/           checks and catalog generation
```

## Attribution

53 skills come from [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) by Corey Haines, vendored at commit `2bf95ed` under the MIT License ([LICENSE.marketingskills](LICENSE.marketingskills)). Each carries its upstream source and license in its frontmatter and an attribution line under its title. Their intake and output sections are rewritten to read and write Quiver; their methods, references and evals are kept as published, with templates, rubrics and examples added where the upstream skill had none.

## Privacy

The plugin has no server and collects nothing. See [PRIVACY.md](PRIVACY.md).

## License

MIT. See [LICENSE](LICENSE).
