// Says where each Quiver id a run wrote came from, and whether each Artemis skill it named exists. Worked out
// from the whole log, as links.ts does for links: a cut result can hide the list an id was copied from, and the
// grader does not see the catalog.
import { catalogSkills } from "../../src/eval/deliverable-shape.ts";
import { isSourceFile, linkSources } from "./links.ts";

type Run = Parameters<typeof linkSources>[0];

const LINK = /https?:\/\/[^\s"'<>()[\]{}`\\|]+/g;
/** An id as Quiver writes it: a short prefix, "_", then the rest (art_205, art_rubric_docs-review). */
const ID = /(?<![\w/@$.-])([a-z]{1,12})_[A-Za-z0-9]+(?:[_-][A-Za-z0-9]+)*(?![\w(])/g;
/** The "id" fields of a result give the prefixes in use, so a field name such as page_property is not taken for an id. */
const ID_FIELD = /"id"\s*:\s*"([a-z]{1,12})_[^"]+"/g;
const SKILL = /(?<![\w-])\/?artemis:([a-z0-9]+(?:-[a-z0-9]+)*)/g;

const idsIn = (text: string, prefixes: ReadonlySet<string>): string[] =>
  [...text.replace(LINK, " ").matchAll(ID)].filter((m) => prefixes.has(m[1]!)).map((m) => m[0]);

/** Each id the run wrote outside a link, with where it had read it before; null when nowhere. */
export function idSources(run: Run): Map<string, string | null> {
  const prefixes = new Set(run.calls.flatMap((c) => [...c.result.matchAll(ID_FIELD)].map((m) => m[1]!)));
  const known = new Map<string, string>();
  const written = new Map<string, string | null>();
  const read = (text: string, source: string) => {
    // A link's last part is an id too, so here links are read as text.
    for (const id of idsIn(text.replace(/https?:\/\/|[/=?&]/g, " "), prefixes)) if (!known.has(id)) known.set(id, source);
  };
  const wrote = (text: string) => {
    for (const id of idsIn(text.replace(/\\[nrt]/g, "\n"), prefixes)) if (!written.has(id)) written.set(id, known.get(id) ?? null);
  };
  read(run.prompt, "the prompt");
  for (const use of run.otherToolUses.filter(isSourceFile)) read(use.result ?? "", `a file the run loaded (${use.name})`);
  for (const call of run.calls) {
    wrote(JSON.stringify(call.args));
    read(call.result, `the result of call ${call.seq} (${call.tool})`);
  }
  wrote(run.finalText);
  return written;
}

export function formatIds(run: Run): string {
  const bySource = new Map<string, string[]>();
  for (const [id, source] of idSources(run)) {
    const where = source ? `from ${source}` : "not found in the prompt, a loaded file or any earlier result";
    bySource.set(where, [...(bySource.get(where) ?? []), id]);
  }
  return bySource.size === 0 ? "(none)" : [...bySource].map(([where, ids]) => `- ${ids.join(", ")}: ${where}`).join("\n");
}

/** The Artemis skills the run named, as /artemis:<name> or artemis:<name>, split by whether the catalog has them. */
export function formatSkillNames(run: Run): string {
  const text = [...run.calls.map((c) => JSON.stringify(c.args)), run.finalText].join("\n");
  const names = [...new Set([...text.matchAll(SKILL)].map((m) => m[1]!))];
  const catalog = new Set(["conventions", ...catalogSkills().map((s) => s.name)]);
  const line = (label: string, list: string[]) => (list.length ? [`- ${label}: ${list.join(", ")}`] : []);
  return [...line("In the catalog, so each is a real skill and command", names.filter((n) => catalog.has(n))), ...line("Not in the catalog (an agent job can still have the name)", names.filter((n) => !catalog.has(n)))].join("\n") || "(none)";
}
