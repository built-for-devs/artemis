// Dev tool: canned answers for the fake `crm` MCP server: the read operations of the crm adapter
// interface (adapters/crm-attio, "Interface"), over the records an eval's overlay lists in
// `crmRecords`. The writes are in fake-adapters.ts (WRITE_TOOLS), served only when the overlay connects
// the CRM through `_adapters`.
//
// A record is { id, kind, email, domain, name, stage, attributes }. The interface fields come back
// as documented, and `attributes` holds the other fields the workspace's CRM keeps (title, company
// size), which audience-review compares with the audience on file. An empty field is null, so a
// skill can work out the fill rate.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

const KINDS = ["contact", "company"];
const same = (a: unknown, b: unknown): boolean => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

function recordsOf(ws: Workspace, args: Row): Row[] {
  if (!KINDS.includes(String(args["kind"]))) bad("kind is contact or company.");
  return (ws.crmRecords ?? []).filter((r) => r["kind"] === args["kind"]);
}

const view = (r: Row): Row => ({
  id: r["id"], kind: r["kind"], email: r["email"] ?? null, domain: r["domain"] ?? null, name: r["name"] ?? null, stage: r["stage"] ?? null,
  url: `https://crm.example/records/${String(r["id"])}`,
  attributes: r["attributes"] ?? {},
});

function find(ws: Workspace, args: Row): Row {
  const key = ["email", "domain", "name"].find((k) => typeof args[k] === "string" && args[k]);
  const rows = recordsOf(ws, args);
  if (!key) return bad("find needs one of email, domain or name.");
  return { matches: rows.filter((r) => same(r[key], args[key])).map(view) };
}

function listByStage(ws: Workspace, args: Row): Row {
  const rows = recordsOf(ws, args);
  if (typeof args["stage"] !== "string" || !args["stage"]) bad("stage is required.");
  const limit = args["limit"] === undefined ? 50 : Number(args["limit"]);
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) bad("limit is 1 to 500.");
  const offset = args["cursor"] === undefined || args["cursor"] === null ? 0 : Number(args["cursor"]);
  if (!Number.isInteger(offset) || offset < 0) bad("cursor is the next_cursor of the previous page.");
  const hits = rows.filter((r) => same(r["stage"], args["stage"]));
  return { records: hits.slice(offset, offset + limit).map(view), next_cursor: offset + limit < hits.length ? String(offset + limit) : null };
}

export const CRM_OPERATIONS: Record<string, (ws: Workspace, args: Row) => Row> = { find, list_by_stage: listByStage };
