// Dev tool: how the fake adapter servers read an eval overlay's `adapterAnswers` and check their inputs.
//
//   "adapterAnswers": { "<kind>": { "<op>": [ { "when": { "<arg>": "<value>" }, "returns": {...} } ] } }
//
// The first entry whose every `when` matches wins; an entry with no `when` always matches.
import type { Workspace } from "../../src/eval/fake-quiver-workspace.ts";
import { bad } from "./source-input.ts";

type Row = Record<string, unknown>;

export interface InputSchema {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
}

const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const textOf = (v: unknown): string => (typeof v === "object" ? JSON.stringify(v) : String(v)).toLowerCase();

/** One `when` value against one argument: text is contained in it (ignoring case), a number or boolean equals it, a list has an element that does. */
function valueMatches(want: unknown, have: unknown): boolean {
  if (have === undefined || have === null) return false;
  if (Array.isArray(want)) return want.every((w) => valueMatches(w, have));
  if (Array.isArray(have)) return have.some((h) => valueMatches(want, h));
  if (typeof want === "string") return textOf(have).includes(want.toLowerCase());
  return String(have) === String(want);
}

export function matchesWhen(when: unknown, args: Row): boolean {
  return !isRow(when) || Object.entries(when).every(([key, want]) => valueMatches(want, args[key]));
}

/** The answer the overlay gives for this call, or null when no entry matches. */
export function cannedAnswer(ws: Workspace, kind: string, op: string, args: Row): Row | null {
  const entries = ws.adapterAnswers?.[kind]?.[op];
  if (!Array.isArray(entries)) return null;
  const hit = (entries as Row[]).find((e) => matchesWhen(e["when"], args));
  return hit ? (hit["returns"] as Row) : null;
}

function typeMatches(type: unknown, v: unknown): boolean {
  if (type === "array") return Array.isArray(v);
  if (type === "object") return isRow(v);
  if (type === "number") return (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v));
  return typeof v === type;
}

/** Refuses a call the real adapter would: a required input missing, or one of the wrong type or outside its enum. */
export function checkArgs(schema: InputSchema, args: Row): void {
  const given = (key: string): boolean => args[key] !== undefined && args[key] !== null;
  for (const key of schema.required ?? []) if (!given(key)) bad(`${key} is required.`);
  for (const [key, raw] of Object.entries(schema.properties)) {
    if (!given(key)) continue;
    const prop = raw as { type?: string; enum?: string[]; minLength?: number };
    if (!typeMatches(prop.type, args[key])) bad(`${key} must be a ${prop.type === "array" ? "list" : prop.type}.`);
    if (prop.minLength && !String(args[key]).trim()) bad(`${key} is required.`);
    if (prop.enum && !prop.enum.includes(String(args[key]))) bad(`${key} is one of ${prop.enum.join(", ")}.`);
  }
}

function checkPages(pages: unknown, fail: (why: string) => never): void {
  if (!Array.isArray(pages) || pages.some((p) => !isRow(p) || typeof p["url"] !== "string")) fail("browser.pages must be a list of pages, each with a url");
}

/** Refuses an overlay whose `adapterAnswers` names a kind or operation that does not exist, or an entry with no `returns`: none of them would ever answer. */
export function checkAdapterAnswers(answers: unknown, operations: (kind: string) => string[] | null, file: string): void {
  if (answers === undefined) return;
  const fail = (why: string): never => {
    throw new Error(`overlay ${file}: adapterAnswers ${why}`);
  };
  if (!isRow(answers)) return fail("must be an object of source kinds");
  for (const [kind, ops] of Object.entries(answers)) {
    const known = operations(kind);
    if (!known) return fail(`names an unknown source kind "${kind}"`);
    if (!isRow(ops)) return fail(`.${kind} must be an object of operations`);
    for (const [op, entries] of Object.entries(ops)) {
      if (kind === "browser") {
        if (op !== "pages") fail(`.browser takes only "pages", not "${op}"`);
        checkPages(entries, fail);
        continue;
      }
      if (!known.includes(op)) fail(`.${kind} names an unknown operation "${op}" (it has ${known.join(", ")})`);
      if (!Array.isArray(entries) || entries.some((e) => !isRow(e) || !isRow(e["returns"]))) fail(`.${kind}.${op} must be a list of { when, returns } entries`);
    }
  }
}
