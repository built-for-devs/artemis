// The output_type rule for scripts/check.mjs.
//
// Quiver checks every saved artifact against the template of its output type. A save_artifact or
// update_artifact call that names no output_type makes Quiver guess one of the skill's templates,
// so an artifact saved apart from the main deliverable is refused for the main template's sections.
// Three rules cover the Output section of a SKILL.md:
//
//   1. A line that says something is saved as its own or a separate artifact must show its
//      save_artifact call, and every save_artifact call starting on that line passes a declared
//      output_type.
//   2. In a skill that declares more than one output type, every save_artifact and update_artifact
//      call or bare mention passes an output_type the skill declares.
//   3. An Output section with more than one save_artifact call passes a declared output_type on
//      every save_artifact call.
//
// A call's arguments run to its closing parenthesis, across lines. A bare mention
// ("a rerun uses `update_artifact`") reads the type from its own sentence or the next one.

const SEPARATE_ARTIFACT = /\b(?:its own|a separate)\s+artifact\b|\bsaved separately\b/i;
const CALL_NAME = /\b(save_artifact|update_artifact)\b/g;
const OUTPUT_TYPE = /\boutput_type"?\s*:\s*"([^"]+)"/g;
const SENTENCE_END = /\.(?:\s|$)/g;

type CallName = "save_artifact" | "update_artifact";

export interface ArtifactCall {
  name: CallName;
  /** Offset of the name in the text searched. */
  start: number;
  /** True when the name is followed by an argument list, false for a bare mention. */
  withArgs: boolean;
  /** The call's arguments, or for a bare mention the rest of its sentence and the next one. */
  span: string;
}

/** The text of the `## Output` section, or "" when there is none. */
export function outputSection(body: string): string {
  const heads = [...body.matchAll(/^## (.+)$/gm)];
  const i = heads.findIndex((h) => /^Output\b/.test(h[1] ?? ""));
  if (i < 0) return "";
  return body.slice(heads[i]!.index, heads[i + 1]?.index ?? body.length);
}

/** Index just past the parenthesis that closes the one at `open`, ignoring parentheses in strings. */
function closingParen(text: string, open: number): number {
  let depth = 0;
  let quoted = false;
  for (let i = open; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && c === "(") depth++;
    else if (!quoted && c === ")" && --depth === 0) return i + 1;
  }
  return text.length;
}

/** Index just past the end of the sentence that holds `from` and `extra` sentences after it. */
function sentenceEnd(text: string, from: number, extra: number): number {
  const ends = [...text.slice(from).matchAll(SENTENCE_END)].map((m) => from + m.index + 1);
  return ends[extra] ?? text.length;
}

/** Every save_artifact and update_artifact call or mention in `text`, which may span lines. */
export function artifactCalls(text: string): ArtifactCall[] {
  const calls: ArtifactCall[] = [];
  for (const match of text.matchAll(CALL_NAME)) {
    const start = match.index;
    const after = start + match[0].length;
    const name = match[1] as CallName;
    const withArgs = /^`?\s*\(/.test(text.slice(after));
    const end = withArgs ? closingParen(text, text.indexOf("(", after)) : sentenceEnd(text, after, 1);
    calls.push({ name, start, withArgs, span: text.slice(after, end) });
  }
  return calls;
}

/** A bare mention may name one output type per deliverable ("for the page with ..., for the audit with ..."); each must be declared. */
function typeProblem(call: ArtifactCall, outputTypes: readonly string[], why: string): string | null {
  const types = [...call.span.matchAll(OUTPUT_TYPE)].map((m) => m[1] ?? "");
  if (types.length === 0) return `${why}, and a ${call.name} call passes no output_type`;
  const undeclared = types.find((t) => !outputTypes.includes(t));
  if (undeclared !== undefined) return `${call.name} passes output_type "${undeclared}", which artemis-output-type does not declare`;
  return null;
}

/** Rule 1: lines saying something is saved as its own or a separate artifact. */
function separateArtifactProblems(section: string, calls: ArtifactCall[], outputTypes: readonly string[]): string[] {
  const out: string[] = [];
  let lineStart = 0;
  for (const line of section.split("\n")) {
    const lineEnd = lineStart + line.length;
    const phrase = SEPARATE_ARTIFACT.exec(line)?.[0];
    if (phrase) {
      const saves = calls.filter((c) => c.name === "save_artifact" && c.withArgs && c.start >= lineStart && c.start <= lineEnd);
      if (saves.length === 0) out.push(`Output says "${phrase}" with no save_artifact call that names its output_type`);
      for (const call of saves) {
        const problem = typeProblem(call, outputTypes, `Output says "${phrase}"`);
        if (problem) out.push(problem);
      }
    }
    lineStart = lineEnd + 1;
  }
  return out;
}

/** The problems the three rules find in a SKILL.md body, given the skill's declared output types. */
export function outputTypeProblems(body: string, outputTypes: readonly string[]): string[] {
  const section = outputSection(body);
  const calls = artifactCalls(section);
  const problems = new Set(separateArtifactProblems(section, calls, outputTypes));
  if (outputTypes.length > 1) {
    for (const call of calls) {
      const problem = typeProblem(call, outputTypes, `the skill declares ${outputTypes.length} output types`);
      if (problem) problems.add(problem);
    }
  }
  const saves = calls.filter((c) => c.name === "save_artifact" && c.withArgs);
  if (saves.length > 1) {
    for (const call of saves) {
      const problem = typeProblem(call, outputTypes, `Output has ${saves.length} save_artifact calls`);
      if (problem) problems.add(problem);
    }
  }
  return [...problems];
}
