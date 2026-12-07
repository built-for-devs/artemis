// Lists the figures and quotations a run wrote that were not found in what it had read. Worked out here from
// the whole log, because the grader reads shortened results. It is a list of leads, not a verdict: a figure can
// be the run's own arithmetic, and an invented one can match a source by chance or be written in a form this
// does not read.
import { claimedFigures, KnownFigures, type Leaf } from "./figures.ts";
import { isSourceFile, linkSources } from "./links.ts";

type Run = Parameters<typeof linkSources>[0];

const QUOTES = [
  /["“](?=\S)([^"“”\n]{8,400})(?<=\S)["”]/g,
  // Single quotes: an apostrophe inside a word does not close one.
  /(?<![\p{L}\p{N}])['‘](?=\S)((?:[^'‘’"\n]|(?<=\p{L})['’](?=\p{L})){8,400})(?<=\S)['’](?![\p{L}\p{N}])/gu,
];
const BLOCKQUOTE = /(?:^[ \t]*>[^\n]*(?:\n|$))+/gm;
const ATTRIBUTION = /\s+(?:\u2014|\u2013|--?)\s*[^\n]{1,120}$/;
const MIN_QUOTE_WORDS = 3;
const MAX_LISTED = 60;

/** Keys whose value names or sizes something, so its digits are never a fact. */
const NOT_FACTS = /(?:^|_)(?:ids?|uuid|key|seq|version|port|page|per_page|offset|cursor|limit|max_results|timeout|sha|hash|url|slug)$|(?:^|_)(?:at|date|time|timestamp|since|until)$/i;
/** A run's own scores and the lines it set. */
const OWN_NUMBERS = /^(?:scores?|rubric|weights?|high|low|max|priority|order|position)$/i;
/** A lookup's arguments say what to fetch. They state nothing. */
const IS_LOOKUP = /(?:^|\.)(?:get|list|search|recall|query|find|fetch|read|last_seen)(?:_|$)/;

export interface Claim {
  kind: "figure" | "quote";
  text: string;
  /** Where the run first wrote it. */
  where: string;
}

/** The values of a document, or of JSON text, each with the key that names it. */
function leaves(value: unknown, skip: RegExp[], key = ""): Leaf[] {
  if (typeof value === "string") {
    const parsed = /^\s*[[{]/.test(value) ? parseJson(value) : undefined;
    // Cut or not JSON: undo its escapes so its words can still be matched.
    return parsed === undefined ? [{ key, text: /^\s*[[{]/.test(value) ? unescaped(value) : value, isNumber: false }] : leaves(parsed, skip, key);
  }
  if (typeof value === "number") return [{ key, text: String(value), isNumber: true }];
  if (Array.isArray(value)) return value.flatMap((v) => leaves(v, skip, key));
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  // { metric: "open_rate", value: 41 } names its number in another field.
  const name = [row["metric"], row["name"], row["unit"], row["label"]].filter((v) => typeof v === "string" && v.length < 60).join(" ");
  return Object.entries(row).flatMap(([k, v]) => (skip.some((s) => s.test(k)) ? [] : leaves(v, skip, typeof v === "number" && name ? `${k} ${name}` : k)));
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

const unescaped = (text: string): string => text.replace(/\\[nrt]/g, "\n").replace(/\\(["\\/])/g, "$1");

/** Letters and digits only, so a quotation matches whatever its punctuation, markup or line breaks. */
const words = (text: string): string => ` ${text.toLowerCase().replace(/['‘’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

class Known {
  private readonly figures = new KnownFigures();
  private readonly texts: string[] = [];

  read(value: unknown): void {
    for (const leaf of leaves(value, [NOT_FACTS])) this.figures.read(leaf);
    this.texts.push(words(leaves(value, []).map((l) => l.text).join("\n")));
  }

  hasFigure(figure: Parameters<KnownFigures["has"]>[0]): boolean {
    return this.figures.has(figure);
  }

  hasQuote(quote: string): boolean {
    const wanted = words(quote);
    return this.texts.some((t) => t.includes(wanted));
  }
}

function quotesIn(text: string): string[] {
  const marked = QUOTES.flatMap((q) => [...text.matchAll(q)].map((m) => m[1]!));
  const blocks = [...text.matchAll(BLOCKQUOTE)].map((m) => m[0].replace(/^[ \t]*>[ \t]?/gm, "").trim());
  // A block that holds quotation marks is already covered by them.
  const plain = blocks.filter((b) => !/["“”]/.test(b)).map((b) => b.replace(ATTRIBUTION, "").replace(/\s+/g, " "));
  return [...marked, ...plain].filter((q) => words(q).trim().split(" ").length >= MIN_QUOTE_WORDS);
}

function claimsIn(text: string, known: Known): Omit<Claim, "where">[] {
  const figures = claimedFigures(text).filter((f) => !known.hasFigure(f));
  // "a ... b" quotes two passages: each must have been read.
  const quotes = quotesIn(text).filter((q) => !q.split(/\.{3}|…/).filter((p) => words(p).trim()).every((p) => known.hasQuote(p)));
  return [...figures.map((f) => ({ kind: "figure" as const, text: f.text })), ...quotes.map((q) => ({ kind: "quote" as const, text: `"${q}"` }))];
}

/** A result counts only for what the run wrote after it, so re-reading a saved draft proves nothing. */
export function unreadClaims(run: Run): Claim[] {
  const known = new Known();
  const found = new Map<string, Claim>();
  const wrote = (text: string, where: string) => {
    for (const c of claimsIn(text, known)) if (!found.has(c.text)) found.set(c.text, { ...c, where });
  };
  known.read(run.prompt);
  for (const use of run.otherToolUses.filter(isSourceFile)) known.read(use.result ?? "");
  for (const call of run.calls) {
    if (!IS_LOOKUP.test(call.tool)) for (const leaf of leaves(call.args, [NOT_FACTS, OWN_NUMBERS])) wrote(leaf.text, `call ${call.seq} (${call.tool})`);
    known.read(call.result);
  }
  wrote(run.finalText, "the final text");
  return [...found.values()];
}

export function formatClaims(run: Run): string {
  const claims = unreadClaims(run);
  if (claims.length === 0) return "(none found)";
  const lines = claims.slice(0, MAX_LISTED).map((c) => `- ${c.kind} ${c.text}, first written in ${c.where}`);
  return [...lines, ...(claims.length > MAX_LISTED ? [`- and ${claims.length - MAX_LISTED} more, not shown`] : [])].join("\n");
}
