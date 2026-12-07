// What Quiver Hosted does with a skill's deliverable on save_artifact and update_artifact: refuses an
// output type nothing declares, refuses a deliverable missing its template's sections, and routes the
// score by the rubric's lines. At or above high: saved for review. Between the lines: saved for review, and
// Quiver raises a yes_no. Below low: saved as a draft, and Quiver raises a redraft yes_no. High is
// compared with the exact score and low with the score to one decimal, so 7.96 does not reach a high of 8
// and a score equal to low is between. Quiver's installed (workspace) skills are not modelled.
import { z } from "zod";
import { catalogSkills, missingSections, type CatalogSkill } from "./deliverable-shape.ts";
import { fail, type Row, type StoreCtx } from "./fake-quiver-types.ts";
import { selectRubric } from "./rubric-body.ts";

const MAX_QUESTION = 500;
const hits = z.array(z.string().trim().min(1).max(500)).max(50).optional();
const scoreFields = { value: z.number().min(0), max: z.number().positive().max(1000), reason: z.string().trim().max(2000).optional(), sure_no_hits: hits };
const atMostMax = [(s: { value: number; max: number }) => s.value <= s.max, "value is at most max"] as const;

export const saveScore = z.object(scoreFields).refine(...atMostMax);
export const updateScore = z.object({ ...scoreFields, rubric_output_type: z.string().trim().min(1).max(64) }).refine(...atMostMax);

export interface Deliverable {
  skill: CatalogSkill | null;
  outputType: string | null;
}

type Outcome = "above_high" | "between" | "below_low";
interface Lines {
  high: number;
  low: number;
  rubric: "workspace" | "shipped";
}
export interface Route extends Lines {
  outcome: Outcome;
  score: number;
  scale: 10 | 100;
  outOf10: number;
  status: "review" | "draft";
}

/** A call's output type, or undefined when it names none. */
export function outputTypeOf(raw: unknown): string | undefined {
  const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return value && value !== "none" ? value : undefined;
}

function distance(a: string, b: string): number {
  return [...a].reduce((row, ca, i) => {
    const next = [i + 1];
    for (const [j, cb] of [...b].entries()) next.push(Math.min(next[j]! + 1, row[j + 1]! + 1, row[j]! + (ca === cb ? 0 : 1)));
    return next;
  }, Array.from({ length: b.length + 1 }, (_, i) => i))[b.length]!;
}

function closest(name: string, names: string[]): string[] {
  const related = (n: string) => (n.includes(name) || name.includes(n) ? 0 : 1);
  return [...names].sort((a, b) => related(a) - related(b) || distance(name, a) - distance(name, b) || a.localeCompare(b)).slice(0, 3);
}

/** Refuses an output type no skill declares and no workspace rubric covers. `field` names the argument when it is not output_type. */
export function refuseUnknownType(ctx: StoreCtx, raw: unknown, field?: string): void {
  const type = outputTypeOf(raw);
  if (!type || (field && type === "unknown")) return;
  const known = [...new Set(catalogSkills().flatMap((s) => s.outputTypes))];
  if (known.includes(type) || selectRubric(ctx.ws.rubrics, type)) return;
  const near = closest(type, known);
  const message = `Unknown output_type "${type}": no catalog or installed skill declares it and this workspace has no rubric for it, so nothing could check or score it. Closest valid output types: ${near.join(", ")}. list_skills shows every skill's output_type; leave output_type out to use the skill's own.`;
  fail(JSON.stringify({ error: "unknown_output_type", output_type: type, closest: near, message: field ? `${field}: ${message}` : message, ...(field ? { field } : {}) }));
}

function templateFor(d: Deliverable): string | null {
  if (!d.outputType) return null;
  const owners = d.skill ? [d.skill, ...catalogSkills()] : catalogSkills();
  return owners.map((s) => s.templates.get(d.outputType!)).find(Boolean) ?? null;
}

/** The output type of a save: the call's, else the skill's. A skill with several uses the one whose template the content fits best. */
export function deliverableOf(input: { outputType?: unknown; runSkill?: unknown; skillUsed?: unknown; content: string }): Deliverable {
  const named = (raw: unknown) => catalogSkills().find((s) => s.name === String(raw ?? "").trim().toLowerCase().replace(/^artemis:/, ""));
  const skill = named(input.runSkill) ?? named(input.skillUsed) ?? null;
  const explicit = outputTypeOf(input.outputType);
  if (explicit || !skill) return { skill, outputType: explicit ?? null };
  const missing = (t: string) => (skill.templates.has(t) ? missingSections(skill.templates.get(t)!, input.content).length : Number.POSITIVE_INFINITY);
  return { skill, outputType: [...skill.outputTypes].sort((a, b) => missing(a) - missing(b) || 0)[0] ?? null };
}

const choicesOf = (d: Deliverable): string => (d.skill && d.skill.outputTypes.length > 1 ? ` (${d.skill.name} has: ${d.skill.outputTypes.join(", ")})` : "");

/** Refuses a deliverable without its template's sections. With `previous`, only the sections an update drops are refused. */
export function refuseMissingSections(d: Deliverable, content: string, opts: { hasRun?: boolean; previous?: string } = {}): void {
  const template = templateFor(d);
  if (!template) return;
  const before = opts.previous === undefined ? [] : missingSections(template, opts.previous);
  const missing = missingSections(template, content).filter((s) => !before.includes(s));
  if (missing.length === 0) return;
  const many = missing.length === 1 ? "a section" : `${missing.length} sections`;
  const list = missing.join("; ");
  const next = opts.hasRun ? "Add them in the template's order and save again." : "Load the skill with get_skill first: it returns the template, then save with its run_id.";
  const message =
    opts.previous === undefined
      ? `This ${d.outputType} is missing ${many} its template requires: ${list}. ${next} The output_type argument selects the template${choicesOf(d)}; pass it when this is a different deliverable.`
      : `This update removes ${many} the ${d.outputType} template requires: ${list}. Keep ${missing.length === 1 ? "it" : "them"} and update again. If this artifact is a different deliverable, pass output_type to update_artifact to select its template${choicesOf(d)}.`;
  fail(JSON.stringify({ error: "missing_sections", output_type: d.outputType, missing, message }));
}

function linesFor(ctx: StoreCtx, d: Deliverable, audience: string | null): Lines | null {
  if (!d.outputType) return null;
  const own = selectRubric(ctx.ws.rubrics, d.outputType, audience);
  if (own) return { high: Number(own.rubric["high"]), low: Number(own.rubric["low"]), rubric: "workspace" };
  const owners = d.skill ? [d.skill, ...catalogSkills()] : catalogSkills();
  const shipped = owners.map((s) => s.lines.get(d.outputType!)).find(Boolean);
  return shipped ? { ...shipped, rubric: "shipped" } : null;
}

/** Where the rubric's lines send a score, or null when the output type has no rubric. */
export function routeScore(ctx: StoreCtx, d: Deliverable, score: { value: number; max: number }, audience: string | null = null): Route | null {
  const lines = linesFor(ctx, d, audience);
  if (!lines) return null;
  const scale = lines.high <= 10 ? 10 : 100;
  const ratio = score.value / score.max;
  const scaled = Math.round(ratio * scale * 10) / 10;
  // The margin is for float error only: 29 / 50 * 100 is just under 58.
  const outcome: Outcome = ratio * scale >= lines.high - 1e-9 ? "above_high" : scaled < lines.low ? "below_low" : "between";
  return { ...lines, outcome, score: scaled, scale, outOf10: Math.round(ratio * 100) / 10, status: outcome === "below_low" ? "draft" : "review" };
}

function questionFor(title: string, status: string, r: Route): string {
  const scored = `It scored ${r.score}/${r.scale}`;
  const build = (t: string) =>
    r.outcome === "between"
      ? `Ship "${t}" as it is? ${scored}, between the rubric's low (${r.low}) and high (${r.high}) lines.`
      : `Redraft "${t}"? ${scored}, below the rubric's low line (${r.low}), and is ${status === "draft" ? "saved as a draft" : `still ${status}`}.`;
  const over = build(title).length - MAX_QUESTION;
  return over <= 0 ? build(title) : build(`${title.slice(0, Math.max(0, title.length - over - 1))}…`);
}

/** The route as the result's `score_route`, after raising the decision it calls for and closing the artifact's earlier score decisions. */
export function applyRoute(ctx: StoreCtx, artifact: Row, d: Deliverable, r: Route, notes?: string): Row {
  const now = ctx.now().toISOString();
  const version = Number(artifact["version"] ?? 1);
  const prefix = `score:${String(artifact["id"])}:`;
  const key = `${prefix}${version > 1 ? `v${version}:` : ""}${r.outcome}`;
  const stale = ctx.ws.decisions.filter((x) => x["status"] === "pending" && String(x["idempotency_key"] ?? "").startsWith(prefix) && x["idempotency_key"] !== key);
  for (const x of stale) Object.assign(x, { status: "done", completed_at: now, completion_note: `Superseded: rescored ${r.score}/${r.scale} on version ${version}.` });
  const route = { outcome: r.outcome, score: r.score, scale: r.scale, high: r.high, low: r.low, rubric: r.rubric, status: artifact["status"] };
  const superseded = stale.length > 0 ? { superseded_decision_ids: stale.map((x) => x["id"]) } : {};
  if (r.outcome === "above_high") return { ...route, decision_id: null, ...superseded };
  const raised = ctx.ws.decisions.find((x) => x["idempotency_key"] === key) ?? scoreDecision(ctx, artifact, d, r, key, notes);
  return { ...route, decision_id: raised["id"], ...superseded };
}

function scoreDecision(ctx: StoreCtx, artifact: Row, d: Deliverable, r: Route, key: string, notes?: string): Row {
  const redraft = r.outcome === "below_low";
  const decision: Row = {
    id: ctx.id("dec"), type: "yes_no", status: "pending", question: questionFor(String(artifact["title"]), String(artifact["status"]), r), summary: notes ?? null, reason: notes ?? null,
    skill: d.skill?.name ?? null, created_by: d.skill?.name ?? null, artifact_id: artifact["id"], score: Math.min(10, r.outOf10), idempotency_key: key, created_at: ctx.now().toISOString(),
    ...(redraft ? { recommend: "yes" } : {}),
    ...(redraft && d.skill ? { action: { skill: d.skill.name, params: { step: "redraft", artifact_id: artifact["id"] } } } : {}),
  };
  ctx.ws.decisions.push(decision);
  return decision;
}
