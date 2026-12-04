// What decides an eval case's outcome after its prompts are built: the turn limit, what the
// grader is shown from the run, how the grader's reply is read, and when a case passes.
// The release fingerprint (src/release/fingerprint-probe.ts) sees every prompt an eval sends but
// none of this, so a change here makes `artemis release` run every skill (src/release/scope.ts).
import { z } from "zod";
import { extractJson } from "../util/json.ts";

/** Turns an eval's agent loop may take before it fails. */
export const EVAL_MAX_TURNS = 20;

/** Longest slice of the run's Quiver writes the grader sees. */
const MAX_WRITES_CHARS = 8000;

export interface AssertionResult {
  assertion: string;
  pass: boolean;
  reason: string;
}

export interface CaseResult {
  id: number;
  results: AssertionResult[];
  error?: string;
}

/** A case passes only when the run did not error and every assertion passed. */
export function casePassed(c: CaseResult): boolean {
  return !c.error && c.results.every((a) => a.pass);
}

/** The part of the grader's prompt that shows what the run did. */
export function runTranscript(run: { calls: string[]; writes: { tool: string; args: unknown }[]; decisions: unknown; output: string }): string {
  return [
    `Tool calls in order: ${run.calls.join(", ") || "none"}`,
    `Quiver writes: ${JSON.stringify(run.writes.map((w) => ({ tool: w.tool, args: w.args })), null, 1).slice(0, MAX_WRITES_CHARS)}`,
    `Decisions passed to finish: ${JSON.stringify(run.decisions)}`,
    `Final output:\n${run.output}`,
  ].join("\n\n");
}

const GradeSchema = z.object({ results: z.array(z.object({ assertion: z.string(), pass: z.boolean(), reason: z.string().default("") })) });

/** Reads the grader's reply: one result per assertion, matched by text, then by position. */
export function readGrades(assertions: string[], replyText: string): AssertionResult[] {
  const graded = GradeSchema.parse(extractJson(replyText)).results;
  return assertions.map((assertion, i) => {
    const g = graded.find((r) => r.assertion === assertion) ?? graded[i];
    return { assertion, pass: g?.pass ?? false, reason: g?.reason ?? "not graded" };
  });
}
