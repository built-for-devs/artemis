// Dev tool: what a run has written to a fake adapter, so its later reads show it: a filed issue turns up in
// find_issue, an upserted contact in list_by_stage, a new tag in read_ticket. It is kept in memory per workspace
// object, so it lasts as long as the one server process and the eval's workspace itself never changes.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";

type Row = Record<string, unknown>;
type Read = (ws: Workspace) => Row;

interface Written {
  issues: Row[];
  records: Row[];
  tags: Map<string, unknown>;
}

const WRITTEN = new WeakMap<Workspace, Written>();

const writtenTo = (ws: Workspace): Written => WRITTEN.get(ws) ?? { issues: [], records: [], tags: new Map() };
/** Rows with a row in place of the one that has its id, or added at the end. */
const put = (rows: Row[], row: Row): Row[] => (rows.some((r) => r["id"] === row["id"]) ? rows.map((r) => (r["id"] === row["id"] ? row : r)) : [...rows, row]);
const putAll = (rows: Row[], over: Row[]): Row[] => over.reduce(put, rows);

export function recordIssue(ws: Workspace, issue: Row): void {
  const have = writtenTo(ws);
  WRITTEN.set(ws, { ...have, issues: put(have.issues, issue) });
}

export function recordCrm(ws: Workspace, record: Row): void {
  const have = writtenTo(ws);
  WRITTEN.set(ws, { ...have, records: put(have.records, record) });
}

export function recordTags(ws: Workspace, ticketId: string, tags: unknown): void {
  const have = writtenTo(ws);
  WRITTEN.set(ws, { ...have, tags: new Map([...have.tags, [ticketId, tags]]) });
}

export const writtenTags = (ws: Workspace, ticketId: string): unknown => writtenTo(ws).tags.get(ticketId);

/** The workspace with this run's issues and CRM records in it; the same object when there are none. */
export function withWrites(ws: Workspace): Workspace {
  const { issues, records } = writtenTo(ws);
  if (!issues.length && !records.length) return ws;
  return { ...ws, trackerIssues: putAll(ws.trackerIssues ?? [], issues), crmRecords: putAll(ws.crmRecords ?? [], records) };
}

const LISTS: Record<string, string> = { find_issue: "issues", find: "matches", list_by_stage: "records" };

/** An `adapterAnswers` answer to a crm or tracker read, with this run's own writes put into it: `read` runs the same read over them. */
export function cannedWithWrites(ws: Workspace, op: string, args: Row, canned: Row, read: Read): Row {
  const { issues, records } = writtenTo(ws);
  if ((!issues.length && !records.length) || "error" in canned) return canned;
  const own = { ...ws, trackerIssues: issues, crmRecords: records };
  const list = LISTS[op];
  if (op === "get_status") return issues.some((i) => i["id"] === args["id"] || i["key"] === args["id"]) ? read(own) : canned;
  if (!list || !Array.isArray(canned[list])) return canned;
  // A canned record the run has since moved to another stage no longer belongs in the stage it was listed under.
  const kept = (canned[list] as Row[]).filter((r) => op !== "list_by_stage" || !records.some((w) => w["id"] === r["id"]));
  return { ...canned, [list]: putAll(kept, read({ ...own })[list] as Row[]) };
}

/** A support read's answer with the tags this run set. */
export function withTags(ws: Workspace, answer: Row): Row {
  const { tags } = writtenTo(ws);
  const tagged = (t: Row): Row => (tags.has(String(t["id"])) ? { ...t, tags: tags.get(String(t["id"])) } : t);
  return Array.isArray(answer["tickets"]) ? { ...answer, tickets: (answer["tickets"] as Row[]).map(tagged) } : tagged(answer);
}
