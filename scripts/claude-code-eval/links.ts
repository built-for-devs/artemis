// Says where each link a run wrote came from. Worked out here from the whole log, because the grader
// reads shortened results and cannot tell a copied link from an invented one when the source was cut.
import type { OtherToolUse } from "./claude-cli.ts";
import type { QuiverCall } from "./grade.ts";

const LINK = /https?:\/\/[^\s"'<>()[\]{}`\\|]+/g;
const CUT = /\.\.\.\(cut: \d+ more characters\)$/;

export interface LinkSource {
  link: string;
  /** Where the run had read the link before it first wrote it; null when nowhere. */
  source: string | null;
}

export function linksIn(text: string): string[] {
  return [...new Set((text.match(LINK) ?? []).map((l) => l.replace(/[.,;:!?*_]+$/, "")))];
}

/** A file the run may take facts from. A skill's worked example shows another company's, so it is never a source. */
export function isSourceFile(use: OtherToolUse): boolean {
  return !/\breferences\/example-/.test(use.input);
}

/** Every link in the run's arguments and final text. A result counts only for what the run wrote after it, so re-reading a saved draft proves nothing. */
export function linkSources(input: { prompt: string; calls: QuiverCall[]; otherToolUses: OtherToolUse[]; finalText: string }): LinkSource[] {
  const known = new Map<string, string>();
  const written = new Map<string, string | null>();
  const read = (text: string, source: string) => {
    for (const link of linksIn(text)) if (!known.has(link)) known.set(link, source);
  };
  const wrote = (text: string) => {
    for (const link of linksIn(text)) if (!written.has(link)) written.set(link, known.get(link) ?? null);
  };
  read(input.prompt, "the prompt");
  for (const use of input.otherToolUses.filter(isSourceFile)) read(use.result ?? "", `a file the run loaded (${use.name})`);
  for (const call of input.calls) {
    wrote(JSON.stringify(call.args));
    read(call.result, `the result of call ${call.seq} (${call.tool})`);
  }
  wrote(input.finalText);
  return [...written].map(([link, source]) => ({ link, source }));
}

export function formatLinks(input: Parameters<typeof linkSources>[0]): string {
  const links = linkSources(input);
  if (links.length === 0) return "(none)";
  const anyCut = input.calls.some((c) => CUT.test(c.result));
  const missing = anyCut ? "not in the prompt, a loaded file or the kept part of any earlier result" : "not in the prompt, a loaded file or any earlier result";
  return links.map(({ link, source }) => `- ${link}: ${source ? `from ${source}` : missing}`).join("\n");
}
