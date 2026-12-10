// Spawns `claude -p` and collects its output. Dev tool only; nothing in src/ imports it.
import { spawn } from "node:child_process";
import { SOURCE_KINDS } from "./fake-sources.ts";
import { cutText, MAX_LOGGED_RESULT } from "./log-text.ts";

export interface ClaudeRun {
  stdout: string;
  stderr: string;
  code: number | null;
  timedOut: boolean;
}

export interface ClaudeRunOptions {
  /** Flags only. Prompts never go in argv, where other processes can read them. */
  args: string[];
  cwd: string;
  /** Written to stdin: the prompt. stdin is closed either way. */
  stdin?: string;
  timeoutMs: number;
  bin?: string;
  /** The child's environment; defaults to childEnv(process.env). */
  env?: Record<string, string | undefined>;
}

/**
 * Variables the `claude` child may see: what it needs to find its login, its config and the
 * network. Model API keys, tokens and ARTEMIS_* settings (the sealed-case path among them) are
 * never passed, so a run uses the maintainer's Claude login and cannot read them.
 */
export const CHILD_ENV_ALLOW = [
  "PATH", "HOME", "USER", "LOGNAME", "SHELL", "TMPDIR", "TMP", "TEMP", "LANG", "LC_ALL", "LC_CTYPE", "TERM", "TZ",
  "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "http_proxy", "https_proxy", "no_proxy", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE",
  "CLAUDE_CONFIG_DIR", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "SystemRoot", "APPDATA", "LOCALAPPDATA", "USERPROFILE",
] as const;

export function childEnv(env: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of CHILD_ENV_ALLOW) {
    const value = env[name];
    if (value !== undefined) out[name] = value;
  }
  return out;
}

export function runClaude(opts: ClaudeRunOptions): Promise<ClaudeRun> {
  return new Promise((resolve, reject) => {
    const child = spawn(opts.bin ?? process.env["CLAUDE_BIN"] ?? "claude", opts.args, { cwd: opts.cwd, stdio: ["pipe", "pipe", "pipe"], env: opts.env ?? childEnv(process.env) });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 5000).unref();
    }, opts.timeoutMs);
    child.stdout.on("data", (c: Buffer) => (stdout += c.toString("utf8")));
    child.stderr.on("data", (c: Buffer) => (stderr += c.toString("utf8")));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ stdout, stderr, code, timedOut });
    });
    child.stdin.end(opts.stdin ?? "");
  });
}

/** A tool use outside the MCP call log (Skill, Read), with what it returned. */
export interface OtherToolUse {
  name: string;
  /** The arguments as JSON. */
  input: string;
  ok?: boolean;
  result?: string;
}

export interface StreamSummary {
  result: Record<string, unknown> | null;
  finalText: string;
  otherToolUses: OtherToolUse[];
  mcpServers: unknown;
}

/** MCP servers that append their own calls to the call log. */
const LOGGED_SERVERS = new Set<string>(["quiver", "treg", ...SOURCE_KINDS]);
const isLogged = (tool: unknown): boolean => LOGGED_SERVERS.has(/^mcp__(.+?)__/.exec(String(tool))?.[1] ?? "");

type StreamEvent = Record<string, any>;

const blocksOf = (e: StreamEvent): StreamEvent[] => {
  const content = e["message"]?.["content"];
  return Array.isArray(content) ? content : [];
};

/** A tool_result's text: a string, or the text of its blocks. */
function resultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((b: StreamEvent) => (typeof b["text"] === "string" ? b["text"] : "")).filter(Boolean).join("\n");
}

function toolResults(events: StreamEvent[]): Map<string, { ok: boolean; result: string }> {
  const blocks = events.filter((e) => e["type"] === "user").flatMap(blocksOf).filter((b) => b["type"] === "tool_result");
  return new Map(blocks.map((b) => [String(b["tool_use_id"]), { ok: b["is_error"] !== true, result: cutText(resultText(b["content"]), MAX_LOGGED_RESULT) }]));
}

function readEvents(stdout: string): StreamEvent[] {
  const events: StreamEvent[] = [];
  for (const line of stdout.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const event: unknown = JSON.parse(trimmed);
      if (typeof event === "object" && event !== null) events.push(event);
    } catch {
      // A non-JSON line (a warning) is not an event.
    }
  }
  return events;
}

const lastResult = (events: StreamEvent[]): StreamEvent | null => events.findLast((e) => e["type"] === "result") ?? null;

/** How the CLI words a limit: "You've hit your session limit", "Claude AI usage limit reached", "You're out of extra usage", "rate_limit_error". */
const LIMIT_TEXT = /\b(?:usage|session|weekly|daily|monthly|5-hour|spend|opus|sonnet|haiku|fable) limit\b|\bhit your (?:[\w'\u2019.-]+ ){0,4}limit\b|\brate[ _-]?limit|\bout of (?:extra )?usage\b|\btoo many requests\b/i;

/**
 * Whether a run ended because the Claude plan reached a limit. It reads only what the CLI says
 * about the run, never what the model wrote: a result that is not an error is never a limit,
 * whatever its text says.
 * - An error result (`is_error` true): its `api_error_status` is 429, the CLI tagged the last
 *   message `rate_limit`, or its own text or `errors` name a limit.
 * - No result at all: the CLI tagged the last message `rate_limit` or reported a rejected
 *   `rate_limit_event`, or it exited non-zero with a limit named on stderr.
 */
export function hitUsageLimit(run: ClaudeRun): boolean {
  const events = readEvents(run.stdout);
  const result = lastResult(events);
  const tagged = events.findLast((e) => e["type"] === "assistant" && !e["parent_tool_use_id"])?.["error"] === "rate_limit";
  if (!result) {
    const rejected = events.findLast((e) => e["type"] === "rate_limit_event")?.["rate_limit_info"]?.["status"] === "rejected";
    return tagged || rejected || (run.code !== 0 && LIMIT_TEXT.test(run.stderr));
  }
  if (result["is_error"] !== true) return false;
  const texts = [result["result"], ...(Array.isArray(result["errors"]) ? result["errors"] : [])].filter((t): t is string => typeof t === "string");
  return result["api_error_status"] === 429 || tagged || texts.some((t) => LIMIT_TEXT.test(t));
}

/** Parses `--output-format stream-json --verbose` output. */
export function parseStream(stdout: string): StreamSummary {
  const events = readEvents(stdout);
  const result = lastResult(events);
  const init = events.find((e) => e["type"] === "system" && e["subtype"] === "init");
  const results = toolResults(events);
  const otherToolUses = events
    .filter((e) => e["type"] === "assistant" && !e["parent_tool_use_id"])
    .flatMap(blocksOf)
    .filter((b) => b["type"] === "tool_use" && !isLogged(b["name"]))
    .map((b): OtherToolUse => ({ name: String(b["name"]), input: JSON.stringify(b["input"] ?? {}), ...results.get(String(b["id"])) }));
  return { result, finalText: typeof result?.["result"] === "string" ? result["result"] : "", otherToolUses, mcpServers: init?.["mcp_servers"] ?? null };
}
