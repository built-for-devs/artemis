<p align="center">
  <img src=".claude-plugin/icon.png" alt="Artemis" width="96" height="96">
</p>

<h1 align="center">Artemis</h1>

<p align="center">
  Developer marketing and DevRel skills for Claude, grounded in your Quiver workspace.
</p>

<p align="center">
  <a href="#quickstart">Quickstart</a> ·
  <a href="docs/SKILLS.md">Skills</a> ·
  <a href="docs/ADAPTERS.md">Adapters</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="LICENSE">MIT</a>
</p>

---

Artemis gives Claude repeatable workflows for work like drafting a launch post, auditing developer docs, or reviewing the week's metrics. [Quiver Hosted](https://www.quivergtm.dev/) holds your positioning, audiences, voice, research, and results. Claude runs the skills using that context and saves the work back to the workspace. Skills that produce scored deliverables use a rubric; a high score never authorizes publishing.

This repository contains the skill and adapter catalog, an optional Claude Code plugin, and the CLI used to evaluate and release the catalog. For unattended jobs, use the separate [Artemis agent](https://github.com/built-for-devs/artemis-agent).

## Quickstart

You need a **Quiver Hosted workspace** and a Claude client that supports remote MCP (Model Context Protocol) connectors. Use a member or admin account to run skills that save results; viewers have read-only access. You do not need to clone this repo, install Node.js, or create an API token to connect Claude.

1. **Connect Quiver.** Replace `your-workspace` with the slug in your workspace's URL. In Claude chat or Cowork, open **Settings → Connectors → Add custom connector**, name it `quiver`, enter `https://your-workspace.quivergtm.dev/api/mcp`, and sign in. In Claude Code, run this in your terminal, then use `/mcp` in Claude Code to sign in:

   ```bash
   claude mcp add --transport http quiver https://your-workspace.quivergtm.dev/api/mcp
   ```

2. **Run onboarding.** Ask Claude: “Use the Artemis onboarding skill to set up this workspace.” Review any context proposals in Quiver before applying them.
3. **Verify with a first run.** In the same session, ask Claude: “Use the Artemis brief skill to show what needs attention in this workspace.” Claude should load the skill from Quiver and use the connected workspace's context. To try another skill, ask for work in plain language or name a skill from the [catalog](docs/SKILLS.md).

The [Artemis guide in the Quiver docs](https://www.quivergtm.dev/docs/quiver/artemis) covers setup and verification in Claude chat, Cowork and Claude Code.

### The Claude Code plugin (optional)

If you prefer locally installed skills, run these commands in Claude Code:

```
/plugin marketplace add built-for-devs/artemis
/plugin install artemis@artemis
```

The plugin bundles the catalog and a shared `quiver` connector at `https://www.quivergtm.dev/api/mcp`. If you use that connector instead of the workspace-specific one, sign in through `/mcp`. If Quiver can't choose among your eligible workspaces, set a **default workspace for connectors** under **Settings → API tokens** or use the workspace-specific setup above. The plugin has no hooks; invoke skills yourself, for example with `/artemis:onboarding` or `/artemis:brief`.

## What a run looks like

For example, ask Claude to “use `content-draft` to draft a webhooks launch post for platform engineers.” A drafting skill:

1. **Reads Quiver.** Only the context fields and lists the skill declares: positioning, the audience, voice, proof points, research, competitors.
2. **Asks only what Quiver doesn't answer**, and confirms what it already knows in one line instead of asking again.
3. **Follows its method** and fills its template, section by section.
4. **Scores the draft** against your rubric for that output type, with the sure-yes and sure-no lines and a short paragraph on where the strengths and gaps cluster.
5. **Saves the result to Quiver** as an artifact, content item, research entry or context proposal.
6. **Asks for decisions when needed.** Public actions always need approval. For example: "Publish 'Retries you can see' to the blog as drafted? Recommend yes. Scored 8.6/10. Every claim traces to proofPoints."

Answer decisions in the session or on Quiver's **Decisions** page. An approval authorizes the specified action; the decision is closed with a result after carry-out. If no connector can perform the action, the skill hands it back to you. Some skills don't score or require a decision; the catalog identifies the expected decision type for each skill.

## Skills

The [skill catalog](docs/SKILLS.md) is generated from skill frontmatter. On Quiver Hosted or open-source Quiver v2.0.0 or later, Claude can discover skills with `list_skills` and load one with `get_skill`, which supplies the shared conventions, skill instructions, and applicable references and adapters. Highlights by area:

| Area | Skills |
|---|---|
| Platform | `onboarding`, `brief`, `decisions`, `rubric`, `memory`, `context-health`, `context-proposal`, `product-sync` |
| Know the developer | `research-ingest`, `interview-guide`, `jtbd-workshop`, `listening`, `signal-mining`, `win-loss`, `feedback-capture` |
| Positioning and messaging | `positioning-memo`, `messaging-doc`, `audiences`, `battlecards`, `brand-guidelines` |
| Developer experience | `journey-audit`, `docs-audit`, `readme-writer`, `changelog`, `api-docs`, `code-examples`, `agent-readiness` |
| Awareness and demand | `content-strategy`, `content-draft`, `launch`, `distribution`, `newsletter`, `ai-visibility`, `seo-audit` |
| Community | `community-health`, `ambassador-program`, `office-hours`, `beta-program`, `hackathon`, `oss-program` |
| Activation and conversion | `tracking-plan`, `signup-cro`, `onboarding-cro`, `lifecycle-email`, `prospect-scan`, `pql` |
| Revenue | `sales-kit`, `case-study`, `outreach`, `rfp-answers`, `expansion-plays`, `churn-watch` |
| Partnerships | `co-marketing`, `integrations-marketing`, `marketplace-listings`, `partner-program` |
| Measurement and ops | `strategy`, `daily-review`, `weekly-report`, `scorecard-snapshot`, `marketing-audit`, `leadership-report`, `experiments`, `devrel-growth-advisor` |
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

A **connector** gives the client access to a service. An **adapter** tells the skill how to use a tool through a shared interface. For example, a skill can request an analytics funnel whether your workspace uses PostHog, GA4, or Plausible. Installing the plugin doesn't connect those tools. Connect the tools you use, then run `onboarding` to confirm tool and field mappings in Quiver. Mappings are not credentials.

The [adapter catalog](docs/ADAPTERS.md) lists tools and operations by category. If a required adapter is unavailable, the skill stops at the step that needs it and names a supported tool. If an optional adapter is unavailable, the skill continues and reports the gap.

[Treg](https://treg.to) is optional. Some skills use it for paid data such as search results, keyword metrics, or backlinks. If you need it, add `https://treg.to/mcp/` as a connector and follow the [Treg adapter's setup](adapters/treg/SKILL.md).

## Decisions, rubrics and memory

- **Decisions** come in four types: `yes_no` (publish, send, file), `pick_one` (choose between options), `answer` (a question only a person can answer) and `yes_with_changes` (approve with edits, which sends the draft back for a redraft).
- **Rubrics** score each dimension from 0 to 5 and use a normalized total out of 10. In a Claude session, a scored skill looks for a workspace rubric first and can use its shipped rubric when no workspace rubric exists. A low score prompts one redraft; a draft that stays low or scores between the review thresholds goes to a person. The `rubric` skill lets you save or edit workspace rubrics.
- **Memory** holds how to work with each person ("shorter intros", "no posts on Fridays"), never marketing truth. A change to positioning or an audience is a context proposal that a person approves in Quiver.

See the [shared conventions](skills/conventions/SKILL.md) for scoring, approval, and carry-out rules. The [Quiver guide to decisions and agent runs](https://www.quivergtm.dev/docs/quiver/artemis#review-outputs-and-decisions) describes the workspace-side review workflow.

## Quiver Hosted and open-source Quiver

Artemis targets Quiver Hosted. The [open-source Quiver server](https://github.com/built-for-devs/quiver) is a separate, self-hostable product. Quiver Hosted and open-source Quiver v2.0.0 or later both serve the Artemis catalog over MCP: `list_skills` lists the skills and `get_skill` loads one (see the [v2.0.0 release notes](https://github.com/built-for-devs/quiver/releases/tag/v2.0.0)). If you use an earlier open-source version, or locally installed skills with it, what runs depends on the MCP tools available: for example, the conventions put approval requests in a Decisions block when `create_decision` is missing and skip memory when the memory tools are missing.

## Scheduled runs and the agent

If your Claude client supports scheduled tasks, use the prompt in a skill's `schedule.md`. Unattended runs create decisions when needed but don't carry them out. See the [schedule recipes](docs/SKILLS.md#schedule-recipes) for supported skills.

[Artemis agent](https://github.com/built-for-devs/artemis-agent) is the separate runner for scheduled jobs, deploy-triggered jobs, and carrying out answered decisions against Quiver Hosted. Unlike the interactive OAuth setup, the runner uses a restricted workspace agent key. A workspace admin creates it under **Settings → API tokens**. Set `QUIVER_AGENT_KEY` and `QUIVER_MCP_URL` (the workspace MCP endpoint) in the runner's environment, along with its model provider key. Follow the [runner guide](https://www.quivergtm.dev/docs/quiver/artemis-agent) and run its `doctor` check before scheduling jobs. Never paste tokens into Claude or commit them. For a Quiver MCP client other than the runner, see [MCP authentication](https://www.quivergtm.dev/docs/quiver/mcp-server) or the separate [Quiver CLI](https://github.com/built-for-devs/quiver-cli).

## Troubleshooting

| If you see | What to check |
|---|---|
| Quiver tools are missing, authorization fails, or the wrong workspace opens | Check connector sign-in and the workspace slug. In Claude Code use `/mcp`; if the shared connector can't resolve your workspace, use the workspace-specific URL. |
| Reads work, but saving fails | Check that you signed in as a workspace member or admin, not a viewer. |
| No active context version | Run `onboarding`, then review and approve the context in Quiver. |
| A skill names a missing adapter | Check that both the tool and its workspace mapping are available to the session. See the [adapter catalog](docs/ADAPTERS.md). |
| Daily review reports snapshot mode | No live metrics source is connected. [Daily review](skills/daily-review/SKILL.md) still needs Quiver: it reviews stored metrics with “as of” dates and writes no new measurements. If there are no snapshots, it reports that no history is available. |

## Writing your own skills and adapters

Keep company-specific skills in your own repository and install them as custom skills in Quiver. Start with the [skill template](skills/_template/README.md) or [adapter template](adapters/_template/README.md). For changes to the shared catalog, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Use Node.js 22.18 or newer. From a clone of this repository:

```sh
npm ci
npm test            # structural checks, catalog freshness, typecheck, CLI unit tests
npm run build       # build the artemis CLI into dist/
npm run catalog     # regenerate docs/SKILLS.md and docs/ADAPTERS.md after catalog edits
npm run validate    # validate the plugin (requires Claude Code on PATH)
```

The CLI in this repository checks the catalog; it is not the Quiver CLI or the agent runner. Model-backed evals use a fixture workspace, not your Quiver token. Set a model provider key (for example, `ANTHROPIC_API_KEY` for the default gateway), or use a signed-in Claude Code installation:

```sh
node dist/src/cli.js --help
node dist/src/cli.js eval brief                          # gateway
node dist/src/cli.js eval brief --harness claude-code    # Claude Code
```

A catalog version needs a passing, approved release record for the exact commit before Quiver pins it. A release runs only the skills that changed since the last approved commit, plus a fixed sample when a shared piece changed. `artemis release --plan` shows what a release would run and cost, with no model calls. See [Evals and releases](docs/RELEASING.md) for configuration variables, sealed cases, cost, and the approval workflow.

```
.claude-plugin/    the optional Claude Code plugin: manifest, marketplace, icon
connectors/        the Quiver connector (https://www.quivergtm.dev/api/mcp)
skills/            skill instructions and references, conventions, and _template
adapters/          tool instructions and _template
docs/              generated skill and adapter catalogs, releasing guide
scripts/           structural checks, catalog generation, the Claude Code eval harness
src/               the artemis CLI: eval, release, approve, approve-base, verify
tests/             CLI unit tests
fixtures/          the eval workspace the fake Quiver serves
releases/          check records and approvals, one per commit
```

## Attribution

53 skills come from [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) by Corey Haines, last synced with commit `b985a4d` under the MIT License ([LICENSE.marketingskills](LICENSE.marketingskills)). Each carries its upstream source, the commit it last changed at here, and its license in its frontmatter and an attribution line under its title. Their intake and output sections are rewritten to read and write Quiver; their methods, references and evals are kept as published, with templates, rubrics and examples added where the upstream skill had none. Listings for paying partners of the upstream project that a skill does not disclose as such are left out.

4 skills (`decide`, `deep-research`, `skillify`, `watch-video`) come from [coreyhaines31/makerskills](https://github.com/coreyhaines31/makerskills) by Corey Haines, vendored at commit `cd56b17` under the MIT License ([LICENSE.makerskills](LICENSE.makerskills)). They are, with `devrel-growth-advisor`, the skills Quiver shipped that Artemis lacked and kept, moved here so Quiver can serve one catalog. Each makerskills skill carries its source and license in its frontmatter and an attribution line under its title; method text and references are kept as published, with Quiver intake and output, a template, a rubric where it scores, an example and evals added.

## Privacy

The catalog and plugin don't operate a service of their own. For data sent to Quiver, Claude, tool providers, or eval model providers, see [PRIVACY.md](PRIVACY.md). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
