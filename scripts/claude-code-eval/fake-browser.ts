// Dev tool: the fake `browser` MCP server's operations (adapters/browser-playwright, "Interface"), over
// the pages an eval's overlay lists in `adapterAnswers.browser.pages`:
//   { url, title, content, status?, html?, after?: [{ action, target, goto? }] }
// A session is a place in those pages: `open` starts one and an `act` with a matching `after` moves it.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { matchesWhen } from "./adapter-answers.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

/** Open sessions, per workspace: one server process serves one workspace. */
const SESSIONS = new WeakMap<Workspace, Map<string, Row>>();

function sessionsOf(ws: Workspace): Map<string, Row> {
  const have = SESSIONS.get(ws) ?? new Map<string, Row>();
  SESSIONS.set(ws, have);
  return have;
}

/** A URL without its scheme, "www." and trailing slash, so the ways of writing one address are the same page. */
function address(url: string): string {
  const bare = url.trim().replace(/^[a-z]+:\/\//i, "").replace(/^www\./i, "").replace(/\/+(?=$|[?#])/, "");
  return bare.replace(/^[^/?#]+/, (host) => host.toLowerCase());
}

/** The listed page at a URL (its #fragment ignored when no page lists it), or a 404 page. */
function pageAt(ws: Workspace, url: string): Row {
  const pages = (ws.adapterAnswers?.["browser"]?.["pages"] ?? []) as Row[];
  const find = (wanted: string): Row | undefined => pages.find((p) => address(String(p["url"])) === wanted);
  return find(address(url)) ?? find(address(url.replace(/#.*$/, ""))) ?? { url, title: "Not found", content: "Not found", status: 404 };
}

const place = (page: Row): Row => ({ url: page["url"], title: page["title"] ?? "" });

function pageOf(ws: Workspace, args: Row): Row {
  const id = String(args["session_id"]);
  return sessionsOf(ws).get(id) ?? bad(`unknown session_id ${id}: open a page first.`);
}

export function openPage(args: Row, ws: Workspace): Row {
  const sessions = sessionsOf(ws);
  const page = pageAt(ws, String(args["url"]));
  const id = `session_${sessions.size + 1}`;
  sessions.set(id, page);
  return { session_id: id, ...place(page), status: page["status"] ?? 200 };
}

export function readPage(args: Row, ws: Workspace): Row {
  const page = pageOf(ws, args);
  const content = args["format"] === "html" ? (page["html"] ?? page["content"]) : page["content"];
  return { ...place(page), content: content ?? "" };
}

export function screenshotPage(args: Row, ws: Workspace): Row {
  const page = pageOf(ws, args);
  const name = address(String(page["url"])).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
  const full = args["full_page"] === true;
  return { file_path: `/tmp/screenshots/${name}${full ? "-full" : ""}.png`, width: 1280, height: full ? 3200 : 720 };
}

/** The page's `after` entry for an action: the one whose target is exactly the call's, else the first whose target the call's contains. */
function afterOf(page: Row, action: string, args: Row): Row | undefined {
  const plain = (v: unknown): string => String(v ?? "").trim().toLowerCase();
  const entries = ((page["after"] ?? []) as Row[]).filter((a) => a["action"] === action);
  const exact = entries.find((a) => a["target"] !== undefined && plain(a["target"]) === plain(args["target"]));
  return exact ?? entries.find((a) => matchesWhen(a["target"] === undefined ? undefined : { target: a["target"] }, args));
}

export function actOnPage(args: Row, ws: Workspace): Row {
  const page = pageOf(ws, args);
  const action = String(args["action"]);
  const passive = action === "scroll" || action === "wait";
  if (!passive && !args["target"]) bad(`target is required for ${action}.`);
  const after = afterOf(page, action, args);
  if (typeof after?.["goto"] !== "string") return { ok: passive || Boolean(after), ...place(page) };
  const next = pageAt(ws, after["goto"]);
  sessionsOf(ws).set(String(args["session_id"]), next);
  return { ok: true, ...place(next) };
}
