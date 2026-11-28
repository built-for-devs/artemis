# Privacy

The Artemis plugin is a set of skills, adapters, one connector definition and one session-start hook. It has no server, no analytics and no telemetry, and it collects nothing.

## Where your data goes

- **Your Quiver workspace.** Skills read and write your Quiver Hosted workspace through the `quiver` connector (`https://www.quivergtm.dev/api/mcp`, or your workspace's own URL). What Quiver stores and how it handles it is governed by your agreement with Quiver.
- **Tools you connect.** When a skill uses an adapter (a CRM, analytics, email, social, a repo, Treg, and so on), it sends that tool the request the skill needs, through the connector or token you set up. Each tool's own privacy policy applies.
- **Claude.** Skills run inside your Claude session (chat, Cowork or Claude Code), under your agreement with Anthropic.

## What the plugin never does

- It never sends data anywhere you haven't connected.
- It never stores marketing data, credentials or personal data in the plugin or on your disk. The session-start hook only prints an instruction into the session.
- It never posts, publishes, sends or contacts anyone without a decision you answered yes.

## The Artemis agent

If your team runs the [Artemis agent](https://github.com/built-for-devs/artemis-agent), it runs on your own host with your own keys. Its logs stay on that host, or go to the OpenTelemetry endpoint you configure.

## Contact

Open an issue at https://github.com/built-for-devs/artemis/issues.
