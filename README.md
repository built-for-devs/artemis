# Artemis

Artemis is the agentic marketing layer for [Quiver](https://quivergtm.dev). It is a Claude plugin of developer-marketing skills that read and write a Quiver Hosted workspace. Every output is scored against a rubric your team owns, and anything that would leave the workspace (a post, an email, a pull request) becomes a decision a person approves first.

The plugin works in Claude chat, Cowork and Claude Code. The [Artemis agent](https://github.com/tessak22/artemis-agent) runs the same skills unattended, on a schedule or on deploy events, and carries out the decisions your team answers in Quiver.

## Install

In Claude Code:

```
/plugin install artemis --marketplace tessak22/artemis
```

In Claude chat or Cowork, add `https://github.com/tessak22/artemis` as a plugin marketplace from the plugin settings and install `artemis`.

## Connect Quiver

The plugin brings its own Quiver connector, `https://www.quivergtm.dev/api/mcp`. You sign in with your Quiver account and pick your workspace; every write is credited to you.

- **Claude chat and Cowork:** open the plugin's Connectors tab and connect `quiver`.
- **Claude Code:** run `/mcp`, pick `quiver`, and sign in.

If you'd rather connect your workspace's own URL, add `https://<your-workspace>.quivergtm.dev/api/mcp` as a custom connector named `quiver` (claude.ai: Settings → Connectors → Add custom connector; Claude Code: `claude mcp add --transport http quiver <url>`).

Then run `/artemis:onboarding`. It checks the connection, drafts context from your site if the workspace is empty, sets up your audiences, writes your voice and first rubrics, and turns on decision notifications.

### Optional: Treg

[Treg](https://treg.to) is one account in front of the paid data providers some skills use: SERP, keyword volume and difficulty, backlinks, Google AI Overviews, social follower data, enrichment and scraping. Connect it as a custom connector at `https://treg.to/mcp/`. Skills that need paid data say what Treg would unlock when it isn't connected, and run on their base path.

## How it works

- **Quiver holds the truth.** Positioning, audiences, voice, research, content, rubrics, decisions and memory live in your workspace. The plugin stores nothing.
- **Context is proposed, never applied.** When a skill finds a reason to change positioning or an audience, it proposes the change; a person approves it in Quiver.
- **Every output is scored.** Each skill ships a default rubric. Save it to your workspace with `/artemis:rubric` and edit it there.
- **Nothing publishes without a decision.** Skills draft and save. Posting, sending, publishing and merging happen only after a person says yes, in `/artemis:decisions` or on Quiver's Decisions page.
- **A brief at the start of every session.** In Cowork and Claude Code a hook runs `/artemis:brief`: what's due, pending decisions, artifacts in review, context proposals and the last agent runs. In chat, type `/artemis:brief`.

## Layout

```
.claude-plugin/        plugin and marketplace manifests
skills/conventions/    rules every skill follows
skills/<skill>/        SKILL.md, references/ (method, template, rubric, example), evals/evals.json
skills/_template/      copy this to write a skill
adapters/_template/    copy this to support a new tool
connectors/            the Quiver connector
hooks/                 the session-start hook
```

Every skill declares what it reads, pulls and writes, which adapters it needs, which rubric it scores against and which decision it ends with, under `metadata` in its frontmatter. The keys are defined in `skills/conventions/SKILL.md`.

## Writing your own skills and adapters

Your company's own skills (a CRM importer with your fields, your SDK reference, named author voices) belong in your own plugin layer. Copy `skills/_template/` or `adapters/_template/` and follow the README in each.

## Attribution

The 53 skills from [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) by Corey Haines are vendored into `skills/` under the MIT License. Each carries its upstream source and license in its frontmatter. Their intake and output sections are rewritten to read and write Quiver. Their methods, references and evals are kept as published, with templates, rubrics and examples added where the upstream skill had none.

## Privacy

The plugin collects nothing. See [PRIVACY.md](PRIVACY.md).

## License

MIT. See [LICENSE](LICENSE).
