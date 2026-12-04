// Canned tool inputs for the fingerprint probe: for each tool, a fixed set of calls built from its
// input schema and from what earlier calls returned. Pure functions; no I/O.

export type Json = Record<string, unknown>;
export interface ToolDefLike {
  name: string;
  description?: string;
  inputSchema?: Json;
}
/** One earlier tool result: which tool returned it and its text. */
export interface Seen {
  name: string;
  output: string;
  isError?: boolean;
}

/** Tools every gateway registry adds on top of the Quiver's. */
export const LOCAL_TOOLS = new Set(["read_skill_file", "load_adapter"]);

type Mode = "valid" | "edge" | "invalid";
type PickId = (key: string) => string | undefined;

function typeOf(s: Json): string {
  const t = s["type"];
  if (Array.isArray(t)) return String(t[0]);
  if (typeof t === "string") return t;
  const alt = (s["anyOf"] ?? s["oneOf"]) as Json[] | undefined;
  return alt?.[0] ? typeOf(alt[0]) : s["properties"] ? "object" : "string";
}

function validString(key: string, s: Json): string {
  const k = key.toLowerCase();
  if (s["format"] === "date-time" || /(date|_at$|^at$|since|until|^from$|^to$|day|week)/.test(k)) return "2026-05-20T09:00:00.000Z";
  if (/url|link|href|site|domain/.test(k)) return "https://example.com/probe";
  if (/email/.test(k)) return "probe@example.com";
  return `probe ${key}`;
}

const isIdKey = (key: string): boolean => /(^id$|_id$|id$|^slug$)/i.test(key);

function sample(s: Json, mode: Mode, key: string, pickId: PickId): unknown {
  const en = s["enum"] as unknown[] | undefined;
  const type = typeOf(s);
  if (mode === "invalid") return en ? "not-in-enum" : type === "string" ? 12345 : type === "number" || type === "integer" ? "not-a-number" : `not-a-${type}`;
  if (en?.length) return mode === "valid" ? en[0] : en[en.length - 1];
  switch (type) {
    case "number":
    case "integer":
      return mode === "valid" ? (typeof s["minimum"] === "number" ? s["minimum"] : 1) : 0;
    case "boolean":
      return mode === "valid";
    case "array":
      return mode === "valid" ? [sample((s["items"] as Json) ?? {}, mode, key, pickId)] : [];
    case "object":
      return mode === "valid" ? fill(s, mode, pickId, false) : {};
    default:
      if (mode === "edge") return "";
      return (isIdKey(key) && pickId(key)) || validString(key, s);
  }
}

/** An input object from a schema: every property, or only the required ones. */
export function fill(s: Json, mode: Mode, pickId: PickId, requiredOnly: boolean): Json {
  const props = (s["properties"] ?? {}) as Record<string, Json>;
  const required = new Set((s["required"] ?? []) as string[]);
  const out: Json = {};
  for (const key of Object.keys(props).sort()) if (!requiredOnly || required.has(key)) out[key] = sample(props[key] ?? {}, mode, key, pickId);
  return out;
}

const VERBS = /^(get|list|update|delete|archive|remove|create|save|set|add|log|record|submit|complete|comment|answer|mark|run|restore|apply|propose|pause|resume)_/;
const noun = (tool: string): string => tool.replace(VERBS, "").replace(/s$/, "");
const norm = (key: string): string => key.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Ids in earlier results, by the tool that returned them. */
function idsByTool(seen: readonly Seen[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const r of seen) {
    if (r.isError) continue;
    const ids = [...r.output.matchAll(/"id"\s*:\s*"([^"]{1,80})"/g)].map((x) => x[1]!).slice(0, 3);
    if (ids.length) out.set(r.name, [...(out.get(r.name) ?? []), ...ids]);
  }
  return out;
}

/** Short string values in earlier JSON results, by normalised key (first two per key). */
function valuesByKey(seen: readonly Seen[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const walk = (v: unknown, key: string, depth: number): void => {
    if (depth > 6) return;
    if (typeof v === "string") {
      const k = norm(key);
      const have = out.get(k) ?? [];
      if (k && v && v.length <= 80 && have.length < 2 && !have.includes(v)) out.set(k, [...have, v]);
    } else if (Array.isArray(v)) v.slice(0, 20).forEach((x) => walk(x, key, depth + 1));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k, depth + 1);
  };
  for (const r of seen) {
    if (r.isError) continue;
    try {
      walk(JSON.parse(r.output), "", 0);
    } catch {
      // Not JSON: nothing to take values from.
    }
  }
  return out;
}

const idPicker = (tool: string, seen: readonly Seen[]): PickId => {
  const ids = idsByTool(seen);
  const wanted = noun(tool);
  return () => {
    for (const [from, list] of ids) if (from.includes(wanted)) return list[0];
    return [...ids.values()][0]?.[0];
  };
};

/** The first calls for a tool: empty, required only, every field, edge values, wrong types. */
export function firstInputs(tool: ToolDefLike, seen: readonly Seen[], adapters: string[]): Json[] {
  if (tool.name === "read_skill_file") {
    const listed = /references\/[^\s,.]+\.[a-z]+/.exec(tool.description ?? "")?.[0];
    return [{ path: "SKILL.md" }, ...(listed ? [{ path: listed }] : []), { path: "references/missing.md" }, { path: "../../package.json" }, { path: "" }, {}];
  }
  if (tool.name === "load_adapter") return [...adapters.slice(0, 2).map((name) => ({ name })), { name: "missing-adapter" }, { name: "../skills/conventions" }, { name: "" }, {}];
  const pickId = idPicker(tool.name, seen);
  const schema = tool.inputSchema ?? {};
  return [{}, fill(schema, "valid", pickId, true), fill(schema, "valid", pickId, false), fill(schema, "edge", pickId, false), fill(schema, "invalid", pickId, false)];
}

/**
 * Filters that match the data: for each optional string or boolean property, one call with only
 * that property set, to a value an earlier result holds under the same key (or a key ending in
 * it: `segment` takes a `contactSegment`). These reach the filtering and sorting code, which an
 * unmatched filter skips by returning nothing.
 */
export function matchingInputs(tool: ToolDefLike, seen: readonly Seen[]): Json[] {
  if (LOCAL_TOOLS.has(tool.name)) return [];
  const schema = tool.inputSchema ?? {};
  const props = (schema["properties"] ?? {}) as Record<string, Json>;
  const required = new Set((schema["required"] ?? []) as string[]);
  const base = fill(schema, "valid", idPicker(tool.name, seen), true);
  const values = valuesByKey(seen);
  const out: Json[] = [];
  for (const key of Object.keys(props).sort()) {
    if (required.has(key)) continue;
    const s = props[key] ?? {};
    const type = typeOf(s);
    if (type === "boolean") out.push({ ...base, [key]: true });
    if (type !== "string" || s["enum"] || isIdKey(key)) continue;
    const k = norm(key);
    const hit = values.get(k) ?? [...values].find(([have]) => have.endsWith(k))?.[1];
    if (hit?.[0]) out.push({ ...base, [key]: hit[0] });
  }
  return out;
}

/** Lists first so later calls can use what they return, destructive tools last, local tools after the Quiver's. */
export function toolOrder(name: string): string {
  const rank = LOCAL_TOOLS.has(name) ? 5 : /^list_/.test(name) ? 0 : /^get_/.test(name) ? 1 : /^(delete|archive|forget|remove)/.test(name) ? 4 : 2;
  return `${rank}${name}`;
}

export const byToolOrder = <T extends { name: string }>(tools: readonly T[]): T[] => [...tools].sort((a, b) => toolOrder(a.name).localeCompare(toolOrder(b.name)));
