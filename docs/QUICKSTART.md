# Run your first Artemis skill

Use the Artemis plugin to work in a Claude session. You need access to a [Quiver Hosted](https://www.quivergtm.dev/) workspace and a Claude client that supports plugins. You don't need the [Artemis agent](https://github.com/built-for-devs/artemis-agent), a separately hosted process for scheduled work.

## 1. Install the plugin

In a Claude Code session, run:

```text
/plugin marketplace add built-for-devs/artemis
/plugin install artemis@artemis
```

In Claude chat or Cowork, add `https://github.com/built-for-devs/artemis` as a marketplace in the plugin settings, then install `artemis`.

## 2. Connect and onboard Quiver

- **Claude Code:** run `/mcp`, select the plugin's `quiver` connector, and sign in.
- **Claude chat or Cowork:** open the plugin's Connectors tab and connect `quiver`.

The connector points to `https://www.quivergtm.dev/api/mcp`. Sign in with your Quiver account and select the workspace; writes are credited to you. If you use a workspace-specific Hosted endpoint, add `https://<your-workspace>.quivergtm.dev/api/mcp` as a custom connector named `quiver` instead.

Run `/artemis:onboarding`. Give it your website, target audience and a few writing examples if Quiver doesn't already have them. It helps you fill in context, save rubrics, and map connected tools. Review the context it drafts before using it as the basis for new work.

Run `/artemis:brief` to verify you see the intended workspace's priorities and decisions. In Cowork and Claude Code, the session-start hook also asks Claude to run the brief. If you see **No active context version found**, finish onboarding; if tools are missing or the connector returns `401`, reconnect and select the workspace again.

## 3. Draft without publishing

Run `/artemis:content-draft` and give it a topic, audience and format. For example: “Draft a blog post explaining how platform engineers should set a retry budget for webhooks.” Use a topic your workspace has evidence for. This skill doesn't require a third-party adapter to draft.

Open the resulting artifact in Quiver to review the draft, its evidence and the rubric score. The separate content record is saved as a draft. Leave the publish decision unanswered if you're only testing; creating a draft doesn't publish it.

If another skill needs a tool you haven't connected, it stops at that step and names the required adapter. See the [skill catalog](SKILLS.md) and [adapter catalog](ADAPTERS.md) to pick your next workflow. If you run Quiver yourself, see [what works with self-hosted Quiver](../README.md#quiver-hosted-and-self-hosted-quiver) before choosing a skill.
