// The rubric body Quiver Hosted accepts, so the fake refuses what Quiver refuses and stores what Quiver
// stores. A body is a JSON object, bare or in one json code fence. Every problem is listed at once.
// `audience` is stored as given, lowercased: "any" names an audience called "any". A rubric for every
// audience has no audience.
import type { Row } from "./fake-quiver-types.ts";

const SLUG = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const FENCE = /^```(?:json)?\s*\n([\s\S]*?)\n```$/;
const GUIDE_SCORES = ["0", "2", "4", "5"] as const;
const MAX_TEXT = 2000;
const MAX_DIMENSIONS = 40;
const MAX_LINES = 50;

export type RubricCheck = { ok: true; rubric: Row } | { ok: false; errors: string[] };

const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const trimmed = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const isLine = (v: unknown): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100;

function textErrors(value: unknown, label: string): string[] {
  if (!trimmed(value)) return [`${label} is required text.`];
  return String(value).length > MAX_TEXT ? [`${label} is over ${MAX_TEXT} characters.`] : [];
}

function listErrors(value: unknown, label: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((l) => typeof l !== "string")) return [`${label} is a list of text.`];
  return value.filter((l: string) => l.trim()).length > MAX_LINES ? [`${label} has more than ${MAX_LINES} lines.`] : [];
}

function dimensionErrors(value: unknown, index: number): string[] {
  const at = `dimensions[${index}]`;
  if (!isRow(value)) return [`${at} is an object.`];
  const guide = isRow(value["guide"]) ? value["guide"] : null;
  return [
    ...(guide ? [] : [`${at}.guide gives what a 0, 2, 4 and 5 look like.`]),
    ...GUIDE_SCORES.flatMap((s) => textErrors(guide?.[s], `${at}.guide.${s}`)),
    ...textErrors(value["name"], `${at}.name`),
    ...textErrors(value["scored"] ?? value["what"], `${at}.scored`),
  ];
}

function thresholdErrors(high: unknown, low: unknown): string[] {
  const errors = [...(isLine(high) ? [] : ["high is a number between 0 and 100."]), ...(isLine(low) ? [] : ["low is a number between 0 and 100."])];
  return errors.length === 0 && Number(low) >= Number(high) ? ["low is below high."] : errors;
}

function bodyErrors(raw: Row, dimensions: unknown[]): string[] {
  return [
    ...(SLUG.test(trimmed(raw["output_type"])) ? [] : ['output_type is a slug matching the skill output, e.g. "content-draft".']),
    ...(dimensions.length === 0 ? ["dimensions needs at least one dimension."] : []),
    ...(dimensions.length > MAX_DIMENSIONS ? [`At most ${MAX_DIMENSIONS} dimensions.`] : []),
    ...dimensions.flatMap(dimensionErrors),
    ...thresholdErrors(raw["high"], raw["low"]),
    ...listErrors(raw["sure_yes"], "sure_yes"),
    ...listErrors(raw["sure_no"], "sure_no"),
    ...textErrors(raw["shape_prompt"], "shape_prompt"),
  ];
}

function storedDimension(d: Row): Row {
  const guide = d["guide"] as Row;
  return {
    name: trimmed(d["name"]),
    scored: trimmed(d["scored"] ?? d["what"]),
    guide: Object.fromEntries(GUIDE_SCORES.map((s) => [s, trimmed(guide[s])])),
    maps_to: trimmed(d["maps_to"]) || null,
  };
}

const storedLines = (v: unknown): string[] => (Array.isArray(v) ? v.map((l: string) => l.trim()).filter(Boolean) : []);

function parseJson(content: string): unknown {
  try {
    return JSON.parse(FENCE.exec(content.trim())?.[1] ?? content);
  } catch {
    return undefined;
  }
}

/** The body as Quiver stores it (unknown keys dropped), or every reason Quiver refuses it. */
export function checkRubricBody(content: string): RubricCheck {
  const raw = parseJson(content);
  if (raw === undefined) return { ok: false, errors: ["A rubric body is JSON: output_type, dimensions, sure_yes, sure_no, high, low, shape_prompt."] };
  if (!isRow(raw)) return { ok: false, errors: ["A rubric body is a JSON object."] };
  const dimensions = Array.isArray(raw["dimensions"]) ? (raw["dimensions"] as unknown[]) : [];
  const errors = bodyErrors(raw, dimensions);
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    rubric: {
      output_type: trimmed(raw["output_type"]),
      audience: trimmed(raw["audience"]).toLowerCase() || null,
      dimensions: (dimensions as Row[]).map(storedDimension),
      sure_yes: storedLines(raw["sure_yes"]),
      sure_no: storedLines(raw["sure_no"]),
      high: raw["high"],
      low: raw["low"],
      shape_prompt: trimmed(raw["shape_prompt"]),
      shipped: raw["shipped"] === true,
    },
  };
}

export type RubricMatch = "audience" | "general" | "other_audience";

/** The rubric for an output type: the audience's own, else one with no audience, else any. The newest wins a tie; `rubrics` is newest first. */
export function selectRubric(rubrics: Row[], outputType: string, audience?: string | null): { rubric: Row; match: RubricMatch } | null {
  const of = rubrics.filter((r) => String(r["output_type"]).toLowerCase() === outputType.trim().toLowerCase());
  const wanted = audience?.trim().toLowerCase() || null;
  const own = wanted ? of.find((r) => r["audience"] && String(r["audience"]).toLowerCase() === wanted) : undefined;
  if (own) return { rubric: own, match: "audience" };
  const general = of.find((r) => !r["audience"]);
  if (general) return { rubric: general, match: "general" };
  return of[0] ? { rubric: of[0], match: "other_audience" } : null;
}
