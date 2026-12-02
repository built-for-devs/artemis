# Privacy

This policy describes the Artemis catalog, optional Claude Code plugin, and catalog-checking CLI in this repository. They do not operate a hosted service or send telemetry of their own. The services you use with them handle data as described below.

## Where your data goes

- **Your Quiver workspace.** Skills read workspace context and can write drafts, research, and other records through the [Quiver MCP connector](https://www.quivergtm.dev/docs/quiver/mcp-server). What Quiver stores and how it handles it is governed by your agreement with Quiver.
- **Claude.** The client's model uses your prompt and the data returned by tools to run the skill. Your agreement with Anthropic applies to Claude sessions, including how the client handles session data.
- **Tools you connect.** An adapter can send external services the inputs needed for a request. The provider's privacy policy applies. Configure credentials in the client or runner, not in skill files, workspace field mappings, or chat.

The [skill conventions](skills/conventions/SKILL.md) require a human decision before outbound actions such as publishing or sending. Review the proposed action and any data it would send before you approve it.

## The artemis CLI

`artemis eval` and `artemis release` use a fixture workspace rather than a live Quiver workspace. Eval prompts and relevant fixture data are processed by the configured model provider or through the maintainer's Claude login. The bundled fixtures are synthetic; do not put credentials or customer data in your own cases or fixtures. The release command sends sealed cases to the selected model harness, but does not print their contents or include them in the release record. The standalone Claude Code eval script can write prompts, tool calls, and results locally; see its [harness documentation](scripts/claude-code-eval/README.md).

## The Artemis agent

The [Artemis agent](https://github.com/built-for-devs/artemis-agent) is a separate runner on your infrastructure. It connects to Quiver and a model provider using your credentials. See the runner's logging and OpenTelemetry settings before deploying it.

## Contact

For general questions, open a [GitHub issue](https://github.com/built-for-devs/artemis/issues) without including private workspace data or credentials. Follow the [security policy](SECURITY.md) to report a vulnerability privately.
