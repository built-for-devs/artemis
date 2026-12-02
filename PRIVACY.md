# Privacy

Artemis is a catalog of skills and adapters, served to Claude by Quiver's MCP, plus an optional Claude Code plugin (the same skills and one connector definition) and the `artemis` CLI maintainers use to check the catalog. None of it has a server, analytics or telemetry, and it collects nothing.

## Where your data goes

- **Your Quiver workspace.** Skills read and write your Quiver Hosted workspace through the `quiver` connector (`https://www.quivergtm.dev/api/mcp`). What Quiver stores and how it handles it is governed by your agreement with Quiver.
- **Tools you connect.** When a skill uses an adapter (a CRM, analytics, email, social, a repo, Treg, and so on), it sends that tool the request the skill needs, through the connector or token you set up. Each tool's own privacy policy applies.
- **Claude.** Skills run inside your Claude session (chat, Cowork or Claude Code), under your agreement with Anthropic.

## What Artemis never does

- It never sends data anywhere you haven't connected.
- It never stores marketing data, credentials or personal data in the catalog, the plugin or on your disk.
- It never posts, publishes, sends or contacts anyone without a decision you answered yes.

## The artemis CLI

`artemis eval` and `artemis release` send the eval prompts and the fixture workspace (invented companies, no customer data) to the model provider whose key the maintainer sets, or through the maintainer's own Claude login. Sealed cases are read from outside the repository and their content is never printed or written to a record.

## The Artemis agent

If your team runs the [Artemis agent](https://github.com/built-for-devs/artemis-agent), it runs on your own host with your own keys. Its logs stay on that host, or go to the OpenTelemetry endpoint you configure.

## Contact

Open an issue at https://github.com/built-for-devs/artemis/issues.
