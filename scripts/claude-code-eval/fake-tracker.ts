// Dev tool: canned answers for the fake `tracker` MCP server: the read operations of the tracker
// adapter interface (adapters/tracker-linear, "Interface"), over the issues an eval's overlay lists
// in `trackerIssues`. `create_issue` is left out: filing an issue needs a decision answered yes,
// and no eval that connects the tracker has one.
//
// An issue is { id, key, title, body, state, status_name, assignee, updated_at }. `state` is one of
// open, in_progress, done, canceled; find_issue's `state` filter maps open to open and in_progress,
// closed to done and canceled.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

const STATES = ["open", "closed", "any"];
const OPEN = new Set(["open", "in_progress"]);

const url = (r: Row): string => `https://tracker.example/issues/${String(r["key"] ?? r["id"])}`;
const words = (text: unknown): string[] => String(text ?? "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

function issuesOf(ws: Workspace): Row[] {
  return ws.trackerIssues ?? [];
}

function stateMatches(r: Row, wanted: string): boolean {
  if (wanted === "any") return true;
  const open = OPEN.has(String(r["state"]));
  return wanted === "open" ? open : !open;
}

/** An issue matches when every word of the query appears in its title or body. */
function findIssue(ws: Workspace, args: Row): Row {
  if (typeof args["query"] !== "string" || !args["query"].trim()) bad("query is required.");
  const state = args["state"] === undefined ? "any" : String(args["state"]);
  if (!STATES.includes(state)) bad("state is open, closed or any.");
  const limit = args["limit"] === undefined ? 20 : Number(args["limit"]);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) bad("limit is 1 to 100.");
  const asked = words(args["query"]);
  const hits = issuesOf(ws).filter((r) => {
    const text = new Set(words(`${String(r["title"] ?? "")} ${String(r["body"] ?? "")}`));
    return stateMatches(r, state) && asked.every((w) => text.has(w));
  });
  return { issues: hits.slice(0, limit).map((r) => ({ id: r["id"], key: r["key"] ?? null, title: r["title"], state: r["state"], url: url(r) })) };
}

function getStatus(ws: Workspace, args: Row): Row {
  const id = String(args["id"] ?? "").trim();
  if (!id) bad("id is the issue id or key.");
  const r = issuesOf(ws).find((i) => i["id"] === id || i["key"] === id);
  if (!r) bad(`no issue ${id}.`);
  return { id: r!["id"], key: r!["key"] ?? null, title: r!["title"], state: r!["state"], status_name: r!["status_name"] ?? null, assignee: r!["assignee"] ?? null, updated_at: r!["updated_at"] ?? null, url: url(r!) };
}

export const TRACKER_OPERATIONS: Record<string, (ws: Workspace, args: Row) => Row> = { find_issue: findIssue, get_status: getStatus };
