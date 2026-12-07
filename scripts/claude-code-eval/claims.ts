// Lists the figures and quotations a run wrote without having read them. Worked out here from the whole
// log, because the grader reads shortened results and could not tell a copied number from an invented one.
import { isSourceFile, linkSources } from "./links.ts";

type Run = Parameters<typeof linkSources>[0];

const FIGURE = /(?<![\w.,/#-])[$€£]?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(%?)(?![\w/]|[.,-]\d)/g;
const SOURCE_NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
const QUOTE = /["\u201c](?=\S)([^"\u201c\u201d\n]{12,400})["\u201d]/g;
const MIN_QUOTE_WORDS = 4;
const MAX_LISTED = 60;

export interface Claim {
  kind: "figure" | "quote";
  text: string;
  /** Where the run first wrote it. */
  where: string;
}

/** The text of a value, or of JSON text: its strings and numbers, one per line, without JSON's quotes and escapes. */
function plain(value: unknown): string {
  if (typeof value === "string") return /^\s*[[{]/.test(value) ? jsonText(value) : value;
  if (typeof value === "number") return String(value);
  return value && typeof value === "object" ? Object.values(value).map(plain).filter(Boolean).join("\n") : "";
}

function jsonText(text: string): string {
  try {
    return plain(JSON.parse(text));
  } catch {
    // Cut or not JSON: undo its escapes so its words can still be matched.
    return text.replace(/\\[nrt]/g, "\n").replace(/\\(["\\/])/g, "$1");
  }
}

/** Letters and digits only, so a quotation matches whatever its punctuation, markup or line breaks. */
const words = (text: string): string => ` ${text.toLowerCase().replace(/['‘’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

const numberOf = (text: string): number => Number(text.replace(/,/g, ""));

/** Single digits, years and the numbers inside dates and times say nothing about a source. */
const isPlainCount = (n: number, raw: string): boolean => !/[%$€£.]/.test(raw) && (n < 10 || (n >= 1900 && n < 2100 && !raw.includes(",")));

class Known {
  private readonly numbers = new Set<number>();
  private readonly texts: string[] = [];

  read(text: string): void {
    for (const m of text.match(SOURCE_NUMBER) ?? []) this.numbers.add(numberOf(m));
    this.texts.push(words(text));
  }

  /** The number itself, or for a percentage, the share it rounds from (0.384 for 38%). */
  hasFigure(n: number, percent: boolean): boolean {
    if (this.numbers.has(n)) return true;
    const digits = String(n).split(".")[1]?.length ?? 0;
    return percent && [...this.numbers].some((s) => s > 0 && s <= 1 && Number((s * 100).toFixed(digits)) === n);
  }

  hasQuote(quote: string): boolean {
    const wanted = words(quote);
    return this.texts.some((t) => t.includes(wanted));
  }
}

function claimsIn(text: string, known: Known): Omit<Claim, "where">[] {
  const noLinks = text.replace(/https?:\/\/\S+/g, " ");
  const figures = [...noLinks.matchAll(FIGURE)].filter((m) => !isPlainCount(numberOf(m[1]!), m[0]) && !known.hasFigure(numberOf(m[1]!), m[2] === "%"));
  // "a ... b" quotes two passages: each must have been read.
  const quotes = [...text.matchAll(QUOTE)].filter((m) => {
    if (/\s$/.test(m[1]!)) return false;
    const parts = m[1]!.split(/\.{3}|…/).filter((p) => words(p).trim());
    return words(m[1]!).trim().split(" ").length >= MIN_QUOTE_WORDS && !parts.every((p) => known.hasQuote(p));
  });
  return [...figures.map((m) => ({ kind: "figure" as const, text: m[0] })), ...quotes.map((m) => ({ kind: "quote" as const, text: `"${m[1]!}"` }))];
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
    wrote(plain(call.args), `call ${call.seq} (${call.tool})`);
    known.read(plain(call.result));
  }
  wrote(run.finalText, "the final text");
  return [...found.values()];
}

export function formatClaims(run: Run): string {
  const claims = unreadClaims(run);
  if (claims.length === 0) return "(none)";
  const lines = claims.slice(0, MAX_LISTED).map((c) => `- ${c.kind} ${c.text}, first written in ${c.where}`);
  return [...lines, ...(claims.length > MAX_LISTED ? [`- and ${claims.length - MAX_LISTED} more`] : [])].join("\n");
}
