<p align="center">
  <img src=".claude-plugin/icon.png" alt="Artemis" width="96" height="96">
</p>

<h1 align="center">Artemis</h1>

<p align="center">
  Developer marketing that runs on your team's real positioning, scores its own work, and asks before anything goes out.
</p>

<p align="center">
  <a href="https://www.quivergtm.dev/docs/quiver/artemis">Quick start</a> ·
  <a href="docs/SKILLS.md">175 skills</a> ·
  <a href="docs/ADAPTERS.md">45 adapters</a> ·
  <a href="https://github.com/built-for-devs/artemis-agent">The agent</a> ·
  <a href="LICENSE">MIT</a>
</p>

---

Artemis is the skills catalog for developer marketing and DevRel: 175 skills for the work (positioning memos, launch kits, docs audits, changelogs, comparison pages, community programs, sales kits, weekly reports, AI visibility tracking and more), the adapters they use, and the checks that gate every catalog version. [Quiver](https://quivergtm.dev) is the context layer: it holds your positioning, audiences, voice, research and past results, and it serves this catalog to Claude over its MCP.

Three rules hold for every skill:

- **Quiver first.** Every run starts from your workspace's context, not from a blank prompt or a guess. The plugin stores nothing itself.
- **Every output is scored.** Each deliverable is scored against a rubric your team owns. A weak draft gets one redraft, then goes to a person with the score and the reason.
- **Nothing goes out without a yes.** Posts, emails, pull requests and outreach become decisions. They happen only after a person answers yes, in the session or on Quiver's Decisions page.

It works in Claude chat, Cowork and Claude Code. Recurring skills run as Claude scheduled tasks from their schedule recipes. The [Artemis agent](https://github.com/built-for-devs/artemis-agent) is the self-host path: it runs the same skills on your own host and carries out the decisions your team answers.

## Quick start

Quiver's MCP is the main way in. Add it once in Claude and Artemis is there:

1. If you installed the plugin, sign in to its bundled `quiver` connector at `https://www.quivergtm.dev/api/mcp`. Quiver routes it to your eligible workspace. If you have several, set a **default workspace for connectors** in Quiver under **Settings → API tokens**.
2. If you're adding a custom connector instead, use `https://<slug>.quivergtm.dev/api/mcp`, where `<slug>` is the part before `.quivergtm.dev` in your workspace URL. In Claude chat or Cowork, open **Settings → Connectors → Add custom connector**, name it `quiver`, enter the workspace URL, and sign in. In Claude Code, replace `your-workspace` with your slug, then run `/mcp` in Claude Code to sign in:

   ```bash
   claude mcp add --transport http quiver https://your-workspace.quivergtm.dev/api/mcp
   ```

3. Ask for work in plain words ("write our positioning doc", "run the AI visibility check"). Claude lists the catalog with `list_skills` and loads the method with `get_skill`, which returns the conventions, the skill, its template, its rubric (your workspace's own when you have one), one example and the adapters your workspace has configured.
4. Run the `onboarding` skill the first time ("set up Artemis for our workspace").

The [Artemis guide in the Quiver docs](https://www.quivergtm.dev/docs/quiver/artemis) covers setup and verification in Claude chat, Cowork and Claude Code.

### The Claude Code plugin (optional)

Claude Code users who want the skills installed locally can add the plugin. It is a thin shim: the same `skills/` and `adapters/`, and the bundled Quiver connector. It has no hooks.

```
/plugin marketplace add built-for-devs/artemis
/plugin install artemis@artemis
```

With the plugin, each skill is also a command: `/artemis:<skill>`.

## What a run looks like

Ask in plain words ("draft a launch post for the new webhooks retry API for platform engineers") or name the skill ("use content-draft"). Every skill follows the same path:

1. **Reads Quiver.** Only the context fields and lists the skill declares: positioning, the audience, voice, proof points, research, competitors.
2. **Asks only what Quiver doesn't answer**, and confirms what it already knows in one line instead of asking again.
3. **Follows its method** and fills its template, section by section.
4. **Scores the draft** against your rubric for that output type, with the sure-yes and sure-no lines and a short paragraph on where the strengths and gaps cluster.
5. **Saves the result to Quiver** as an artifact, content item, research entry or context proposal.
6. **Asks for decisions when needed.** Public actions always need approval. For example: "Publish 'Retries you can see' to the blog as drafted? Recommend yes. Scored 8.6/10. Every claim traces to proofPoints."

Answer the decision in the session ("show my decisions", then "yes to 1 and 3") or on Quiver's Decisions page. A yes is carried out by the skill named in the decision, then the decision is closed with a link to what it produced.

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
| Measurement and ops | `strategy`, `daily-review`, `weekly-report`, `marketing-audit`, `leadership-report`, `experiments`, `devrel-growth-advisor` |
| Maker and operator | `decide`, `deep-research`, `skillify`, `watch-video` |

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
  schedule.md                      the schedule recipe, for skills that run on a schedule
```

A schedule recipe is optional. It holds the prompt text to paste into a Claude scheduled task, the cadence (hourly, daily, weekly or weekdays), the unattended rule (the run creates decisions and carries nothing out, then closes with `run_finished`), and the limits it stays within: at most one run per hour, each MCP call under 300 seconds, each result under 150,000 characters. The skills that ship one are listed under [Schedule recipes](docs/SKILLS.md#schedule-recipes).

## Adapters

Skills ask for a category of tool (`crm`, `analytics`, `social`, `repo`), never a specific product. The adapter for the tool your workspace connected does the work, and every adapter in a category implements the same operations. Field mappings live in your Quiver workspace, set by the `onboarding` skill.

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
- **Rubrics** score each dimension 0 to 5 and route on the total out of 10: at or above the high line the run proceeds, below the low line it redrafts once, and anything in between, or anything public, goes to a person. Every skill ships a rubric; the `rubric` skill saves it to your workspace so you can edit it.
- **Memory** holds how to work with each person ("shorter intros", "no posts on Fridays"), never marketing truth. A change to positioning or an audience is a context proposal that a person approves in Quiver.

The rules behind all of this are in [`skills/conventions/SKILL.md`](skills/conventions/SKILL.md). Quiver's `get_skill` returns it above every skill, every time, and enforces the rules code can enforce (required sections, score lines, idempotency, no publish tools) in its tool handlers.

## Quiver Hosted and self-hosted Quiver

Artemis is built for Quiver Hosted. Capabilities such as decisions, memory, and workspace rubrics depend on the tools your endpoint exposes. With a self-hosted Quiver, the skills that read context and save artifacts work; decisions appear as a Decisions block at the end of each artifact, memory is skipped, rubrics come from the copy shipped with each skill, and the agent does not run.

## Scheduled runs and the agent

For anything recurring, create a Claude scheduled task with the prompt in the skill's `schedule.md`. Each run loads the skill with `get_skill`, creates decisions for anything that needs a person, carries nothing out, and closes its run with `run_finished`.

[artemis-agent](https://github.com/built-for-devs/artemis-agent) is the self-host path: it runs these skills on your own host (local, Vercel, Netlify or Railway) with your own model keys, adds a deploy webhook for `change-pipeline`, and carries out decisions answered in Quiver. It runs this same catalog.

## Writing your own skills and adapters

Your company's own skills (a CRM importer with your fields, your SDK reference, named author voices) belong in your own repo, installed in Quiver as custom skills. Copy [`skills/_template/`](skills/_template/README.md) or [`adapters/_template/`](adapters/_template/README.md) and follow the README in each. Contributions to this repo are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Node 22 or newer.

```
npm install
npm test            # structural checks, catalog freshness, typecheck, CLI unit tests
npm run catalog     # regenerate docs/SKILLS.md and docs/ADAPTERS.md
npm run validate    # claude plugin validate .
npm run build       # build the artemis CLI into dist/
```

The `artemis` CLI checks the catalog. It needs model keys or a Claude login, so it runs on a maintainer's machine, not in CI:

```
node dist/src/cli.js eval brief                          # one skill's evals with a model key (ANTHROPIC_API_KEY)
node dist/src/cli.js eval brief --harness claude-code    # the same evals with your Claude login
node dist/src/cli.js release --sealed ~/artemis-sealed   # evals k times plus sealed cases, writes releases/<sha>.json
node dist/src/cli.js approve <sha> --by "Your Name"      # the second key, stored in the same record
```

A catalog version ships to Quiver Hosted only when the check record and the approval exist for the same commit. [docs/RELEASING.md](docs/RELEASING.md) covers evals, sealed cases, release records and approvals.

```
.claude-plugin/    the optional Claude Code plugin: manifest, marketplace, icon
connectors/        the Quiver connector (https://www.quivergtm.dev/api/mcp)
skills/            175 skills, conventions, and _template
adapters/          45 adapters and _template
docs/              generated skill and adapter catalogs, releasing guide
scripts/           structural checks, catalog generation, the Claude Code eval harness
src/               the artemis CLI: eval, release, approve
tests/             CLI unit tests
fixtures/          the eval workspace the fake Quiver serves
releases/          check records and approvals, one per commit
```

## Attribution

53 skills come from [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) by Corey Haines, vendored at commit `2bf95ed` under the MIT License ([LICENSE.marketingskills](LICENSE.marketingskills)). Each carries its upstream source and license in its frontmatter and an attribution line under its title. Their intake and output sections are rewritten to read and write Quiver; their methods, references and evals are kept as published, with templates, rubrics and examples added where the upstream skill had none.

4 skills (`decide`, `deep-research`, `skillify`, `watch-video`) come from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) by Corey Haines, vendored at commit `1868b81` under the MIT License ([LICENSE.makerskills](LICENSE.makerskills)). They are, with `devrel-growth-advisor`, the skills Quiver shipped that Artemis lacked and kept, moved here so Quiver can serve one catalog. Each makerskills skill carries its source and license in its frontmatter and an attribution line under its title; method text and references are kept as published, with Quiver intake and output, a template, a rubric where it scores, an example and evals added.

## Privacy

Artemis has no server and collects nothing. See [PRIVACY.md](PRIVACY.md).

## License

MIT. See [LICENSE](LICENSE).
