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

/**
 * How long a run's fake servers get to start. Claude Code's default is 30 seconds; on a busy
 * machine they can take longer, and the session then starts without their tools.
 */
export const MCP_START_TIMEOUT_MS = 120_000;

export function runClaude(opts: ClaudeRunOptions): Promise<ClaudeRun> {
  return new Promise((resolve, reject) => {
    const child = spawn(opts.bin ?? process.env["CLAUDE_BIN"] ?? "claude", opts.args, { cwd: opts.cwd, stdio: ["pipe", "pipe", "pipe"], env: { MCP_TIMEOUT: String(MCP_START_TIMEOUT_MS), ...(opts.env ?? childEnv(process.env)) } });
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
    // A child that died early breaks the pipe; "close" reports that run, so this must not end the whole process.
    child.stdin.on("error", () => undefined);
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
  /** The Claude Code version, from the stream's first event. */
  version?: string;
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

/** The CLI's own words for a 429 that is the server's, not the plan's: "Server is temporarily limiting requests (not your usage limit)". */
const NOT_PLAN_TEXT = /\bnot your usage limit\b/i;
/** An API error that passes: a 5xx, an overload, or a connection that failed. */
const API_DOWN_TEXT = /\bAPI Error: ?5\d\d\b|\boverloaded(?:_error)?\b|\bAPI Error\b.*\b(?:internal server error|connection|network|socket|fetch failed|timed out|ECONN\w*|ENOTFOUND|EAI_AGAIN)\b/i;

/** The CLI's words for a login that does not work. */
const LOGIN_TEXT = /\bplease run \/login\b|\bauthentication_error\b|\binvalid api key\b/i;

/** What the CLI itself reports about how a run ended; never what the model wrote. */
function endOf(run: ClaudeRun) {
  const events = readEvents(run.stdout);
  const result = lastResult(events);
  const error = result?.["is_error"] === true;
  const texts = error ? [result!["result"], ...(Array.isArray(result!["errors"]) ? result!["errors"] : [])].filter((t): t is string => typeof t === "string") : !result && run.code !== 0 ? [run.stderr] : [];
  return {
    result,
    error,
    status: result?.["api_error_status"] as unknown,
    texts,
    tagged: events.findLast((e) => e["type"] === "assistant" && !e["parent_tool_use_id"])?.["error"] === "rate_limit",
    rejected: events.findLast((e) => e["type"] === "rate_limit_event")?.["rate_limit_info"]?.["status"] === "rejected",
  };
}
type End = ReturnType<typeof endOf>;

/** The server limited requests for a moment: the CLI says it is not the plan's limit, and no rejected `rate_limit_event` says otherwise. */
const isBriefLimit = (end: End): boolean => !end.rejected && end.texts.some((t) => NOT_PLAN_TEXT.test(t));

/**
 * Whether a run ended because the Claude plan reached a limit. A result that is not an error is
 * never a limit, whatever its text says.
 * - An error result (`is_error` true): its `api_error_status` is 429, the CLI tagged the last
 *   message `rate_limit`, or its own text or `errors` name a limit.
 * - No result at all: the CLI tagged the last message `rate_limit` or reported a rejected
 *   `rate_limit_event`, or it exited non-zero with a limit named on stderr.
 * The exception is a limit the CLI says is not the plan's. Any other 429 counts as the plan's,
 * because nothing tells the two apart.
 */
export function hitUsageLimit(run: ClaudeRun): boolean {
  const end = endOf(run);
  if ((end.result && !end.error) || isBriefLimit(end)) return false;
  return end.tagged || end.texts.some((t) => LIMIT_TEXT.test(t)) || (end.result ? end.status === 429 : end.rejected);
}

/**
 * Why a run may be tried again, or null when it may not: the process or the API failed before the
 * model gave its result. Null for any result from the model (a turn or budget limit too), for a run
 * that reached our own timeout, and for a plan limit.
 */
export function transientFailure(run: ClaudeRun): string | null {
  if (run.timedOut || hitUsageLimit(run)) return null;
  const end = endOf(run);
  if (end.result && (!end.error || /^error_max/.test(String(end.result["subtype"])))) return null;
  if (isBriefLimit(end)) return "the API limited requests for a moment (not the plan's limit)";
  if (!end.result) return "the process ended without a result";
  if (end.status === 401 || end.status === 403 || end.texts.some((t) => LOGIN_TEXT.test(t))) return "the API refused the login";
  if (typeof end.status === "number" ? end.status >= 500 : end.texts.some((t) => API_DOWN_TEXT.test(t))) return "the API failed or was overloaded";
  return null;
}

/**
 * The servers in `expected` that the session started without, each with its status. `listed` is the
 * init event's `mcp_servers`; output without that list says nothing about the servers.
 */
export function unconnectedServers(expected: readonly string[], listed: unknown): string[] {
  if (!Array.isArray(listed)) return [];
  const status = new Map(listed.map((s: { name?: unknown; status?: unknown }) => [s.name, s.status]));
  return expected.filter((name) => status.get(name) !== "connected").map((name) => `${name} (${status.has(name) ? String(status.get(name)) : "not listed"})`);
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
  return { result, finalText: typeof result?.["result"] === "string" ? result["result"] : "", otherToolUses, mcpServers: init?.["mcp_servers"] ?? null, ...(typeof init?.["claude_code_version"] === "string" ? { version: init["claude_code_version"] } : {}) };
}
