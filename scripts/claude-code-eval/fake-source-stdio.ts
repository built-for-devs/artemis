// Dev tool: one fake source MCP server (one of SOURCE_KINDS: `analytics`, `crm`, `browser` and the rest) for
// `claude -p` evals, like the fake Treg. It exposes the source's operations (see fake-sources.ts)
// with answers drawn from the eval workspace, and appends every call to the same JSON-lines log as
// the fake Quiver, with tool names prefixed by the source ("analytics.", "crm.").
//
// Env:
//   SOURCE_KIND            one of SOURCE_KINDS (required)
//   SOURCE_CALL_LOG        JSON-lines file to append calls to (required)
//   QUIVER_WORKSPACE_FILE  the eval's workspace (required; the answers come from it)
//   SOURCE_BRANDS          comma-separated brand then competitor names the ai-engines answers mention
import { appendFileSync } from "node:fs";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { loadWorkspaceFile } from "../../src/eval/fake-quiver-workspace.ts";
import { answerSource, SOURCE_KINDS, type SourceKind } from "./fake-sources.ts";
import { sourceTools } from "./fake-source-tools.ts";
import { cutText, MAX_LOGGED_RESULT } from "./log-text.ts";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    process.stderr.write(`fake-source-stdio: ${name} is required\n`);
    process.exit(2);
  }
  return value;
}

async function main(): Promise<void> {
  const wanted = requireEnv("SOURCE_KIND");
  const kind = SOURCE_KINDS.find((k) => k === wanted);
  if (!kind) {
    process.stderr.write(`fake-source-stdio: SOURCE_KIND must be one of ${SOURCE_KINDS.join(", ")}, not ${wanted}\n`);
    process.exit(2);
  }
  const brands = (process.env["SOURCE_BRANDS"] ?? "").split(",").filter(Boolean);
  const logFile = requireEnv("SOURCE_CALL_LOG");
  const ws = loadWorkspaceFile(requireEnv("QUIVER_WORKSPACE_FILE"));
  const tools = sourceTools(kind, ws.connectedAdapters?.includes(kind) ?? false, ws.adapterTools?.[kind]);
  let seq = 0;
  const server = new Server({ name: kind, version: "0.0.0-fake" }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const args = (req.params.arguments ?? {}) as Record<string, unknown>;
    let res: { isError: boolean; text: string };
    try {
      const ans = answerSource(kind, req.params.name, args, ws, brands);
      res = { isError: ans.isError, text: typeof ans.body === "string" ? ans.body : JSON.stringify(ans.body) };
    } catch (err) {
      res = { isError: true, text: err instanceof Error ? err.message : String(err) };
    }
    seq += 1;
    try {
      appendFileSync(logFile, `${JSON.stringify({ seq: 20_000 + seq, at: new Date().toISOString(), tool: `${kind}.${req.params.name}`, args, ok: !res.isError, result: cutText(res.text, MAX_LOGGED_RESULT) })}\n`);
    } catch (err) {
      process.stderr.write(`fake-source-stdio: could not write call log: ${err instanceof Error ? err.message : String(err)}\n`);
    }
    return { ...(res.isError ? { isError: true } : {}), content: [{ type: "text" as const, text: res.text }] };
  });
  await server.connect(new StdioServerTransport());
}

main().catch((err) => {
  process.stderr.write(`fake-source-stdio: ${err instanceof Error ? err.stack ?? err.message : String(err)}\n`);
  process.exit(1);
});
