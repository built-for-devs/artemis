// Reads figures out of text and JSON with their units, so "38%" is matched with a percentage and not with a
// 38 in an id, a link or a time. Used on what a run read and on what it wrote (claims.ts).

/** "" is a plain count, which an amount of money may also be written as. */
type Unit = "" | "%" | "money" | "x" | "ms";

interface Amount {
  value: number;
  unit: Unit;
  /** The size of the last digit written: 1,000 for 15k, 0.1 for 4.5. A source may be rounded to it. */
  step: number;
}

export interface Figure {
  /** As written, with its noun when the number alone says too little: "9 customers". */
  text: string;
  amounts: Amount[];
  kind: "single" | "range" | "fraction";
  /** The noun it counts, for a number too common to match alone. */
  noun?: string;
}

/** One value of a JSON document, with the key that names it. Plain text is a leaf with no key. */
export interface Leaf {
  key: string;
  text: string;
  isNumber: boolean;
}

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NOT_FIGURES = [
  /https?:\/\/\S+/gi,
  // Ids: UUIDs, and any token that mixes letters and digits through "-" or "_" (art-42-b, run_1187).
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\b[a-z][a-z0-9]*[-_](?:[a-z0-9]+[-_])*\d[a-z0-9_-]*/gi,
  // Dates and times.
  /\b\d{4}-\d{2}(?:-\d{2})?(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?(?![\w-])/g,
  /\b\d{4}\/\d{2}\/\d{2}\b/g,
  /\b\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:\s?[ap]m)?\b/gi,
  /\b\d{1,2}\s?[ap]m\b/gi,
  new RegExp(`\\b${MONTH}\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s?[-–]\\s?\\d{1,2})?\\b(?!,\\d{3}|%)(?:,?\\s+\\d{4}\\b)?`, "gi"),
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}\\b(?:\\s+\\d{4}\\b)?`, "gi"),
  // Durations and lengths.
  /\b\d+(?:\.\d+)?(?:\s?(?:-|–|to|or)\s?\d+(?:\.\d+)?)?[\s-]?(?:s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|business days?|weeks?|wks?|months?|years?|yrs?|quarters?|words?|chars?|characters?)\b/gi,
  // List markers and references to a numbered thing.
  /^[ \t]*\d+[.)](?=\s)/gm,
  /\b(?:thread|ticket|issue|case|pr|user|customer|sections?|steps?|stages?|calls?|conventions|versions?|pages?|lines?|http|port|status|rfc|top|limit|node(?:\.js)?|python)\s+\d+(?:\.\d+)?(?:\s?(?:-|–|to|and)\s?\d+(?:\.\d+)?)?(?![\w%])/gi,
];

const NUMBER = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?";
const SUFFIX = "%|\\s?percent(?:age points?)?\\b|\\s?pp\\b|\\s?(?:thousand|million|billion)\\b|(?:k|K|m|M|bn|B)\\b|\\s?[x×](?![\\w])|\\stimes(?=\\s(?:as|more|faster|slower|higher|lower|the))|\\s?ms\\b";
const FIGURE = new RegExp(`(?<![\\w.,/#-])([$€£]?)(${NUMBER})(${SUFFIX})?(?:\\s?([-–/])\\s?([$€£]?)(${NUMBER})(${SUFFIX})?)?(?![\\w/]|[.,-]\\d)`, "g");

/** Things a source counts. A number under 10, or one that looks like a year, is a figure only in front of one. */
const NOUN = "(customer|user|developer|engineer|signup|sign-up|account|compan(?:y|ies)|team|interview|respondent|participant|deal|ticket|review|star|download|install|visitor|visit|subscriber|trial|lead|buyer|follower|citation|contributor|employee|member|seat)s?";
const COUNTED = new RegExp(`^\\s+(?:(?!(?:and|or|of|in|to|for|from|by|with|on|at|the)\\s)[a-z][a-z-]*\\s+)?${NOUN}(?<=s)\\b`, "i");
const LABEL_NOUN = new RegExp(NOUN, "gi");
/** A clause about the run's own score, and what follows a number given out of 5, 10 or 100. */
const SCORING = /\b(?:scor(?:e|es|ed|ing)|rubric)\b|^\W*total\b/i;
const OUT_OF = /^\s*(?:of|out of|\/)\s*(?:5|10|100)\b(?!\s+[a-z])|^\s*(?:points?|out of 10+)\b/i;
const DIGIT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

const stem = (noun: string): string => noun.toLowerCase().replace("-", "").replace(/ies$/, "y").replace(/s$/, "");
const isYearLike = (n: number, raw: string): boolean => n >= 1900 && n < 2100 && /^\d{4}$/.test(raw);

function amountOf(currency: string, raw: string, suffix = ""): Amount {
  const s = suffix.trim();
  const scale = /^(k|thousand)$/i.test(s) ? 1e3 : s === "M" || s === "million" || (s === "m" && currency) ? 1e6 : /^(bn|b|billion)$/i.test(s) ? 1e9 : 1;
  const unit: Unit = /^(%|percent|pp)/.test(s) ? "%" : /^(x|×|times)$/.test(s) ? "x" : s === "ms" ? "ms" : currency ? "money" : "";
  const decimals = raw.split(".")[1]?.length ?? 0;
  return { value: Number(raw.replace(/,/g, "")) * scale, unit, step: scale / 10 ** decimals };
}

function figureOf(m: RegExpMatchArray, after: string): Figure {
  const [raw, currency, first, firstSuffix, separator, secondCurrency, second, secondSuffix] = m;
  const noun = COUNTED.exec(after);
  const counted = noun ? { noun: stem(noun[1]!) } : {};
  if (!separator || !second) return { text: raw.trim(), kind: "single", amounts: [amountOf(currency!, first!, firstSuffix)], ...counted };
  // "10-20%" and "$5-10k" give both ends one unit.
  const money = currency || secondCurrency || "";
  return {
    text: raw.trim(),
    kind: separator === "/" ? "fraction" : "range",
    amounts: [amountOf(money, first!, firstSuffix ?? (separator === "/" ? undefined : secondSuffix)), amountOf(money, second, secondSuffix)],
    ...counted,
  };
}

export function figuresIn(text: string): { figure: Figure; before: string; after: string }[] {
  const clean = NOT_FIGURES.reduce((t, pattern) => t.replace(pattern, (m) => " ".repeat(m.length)), text).replace(/(^|[\s(|])[-−+~](?=[$€£]?\d)/gm, "$1 ");
  return [...clean.matchAll(FIGURE)].map((m) => {
    const end = m.index + m[0].length;
    const after = clean.slice(end, end + 60);
    return { figure: figureOf(m, after), before: clean.slice(Math.max(0, m.index - 60), m.index).split("\n").at(-1)!, after };
  });
}

/** The written figures that need a source: not a bare small count or year, and not a score the run gave. */
export function claimedFigures(text: string): Figure[] {
  return figuresIn(text).flatMap(({ figure, before, after }) => {
    const [a, b] = figure.amounts;
    const clause = `${before.split(/[;|]|\.\s/).at(-1)}${after.split(/[;|\n]|\.\s/)[0]}`;
    const inPoints = !figure.noun && figure.amounts.every((x) => x.unit === "" && x.value <= 100);
    if (inPoints && (SCORING.test(clause) || OUT_OF.test(after))) return [];
    const bare = figure.amounts.every((x) => x.unit === "" && x.step === 1);
    if (figure.kind === "fraction") {
      const unclear = b!.value === 10 || b!.value === 100 || b!.value < 10;
      return figure.text === "24/7" || (unclear && inPoints) ? [] : [figure];
    }
    const common = bare && figure.amounts.every((x, i) => x.value < 10 || isYearLike(x.value, figure.text.split(/\s?[-–]\s?/)[i]!));
    if (!common) return [{ text: figure.text, kind: figure.kind, amounts: figure.amounts }];
    const counted = figure.noun && a!.value > 1 ? (COUNTED.exec(after)?.[0] ?? "") : "";
    return counted ? [{ ...figure, text: `${figure.text}${counted.replace(/\s+/g, " ")}` }] : [];
  });
}

/** Every figure in what the run had read so far. */
export class KnownFigures {
  private readonly amounts: Amount[] = [];
  private readonly fractions: [number, number][] = [];
  private readonly counts = new Set<string>();

  read({ key, text, isNumber }: Leaf): void {
    for (const { figure } of figuresIn(text)) {
      const [a, b] = figure.amounts;
      this.amounts.push(...figure.amounts.map((x) => ({ ...x, unit: isNumber ? unitOfKey(key, x) : x.unit })));
      if (figure.kind === "fraction") this.fractions.push([a!.value, b!.value]);
      const nouns = [...(figure.noun ? [figure.noun] : []), ...[...key.matchAll(LABEL_NOUN)].map((m) => stem(m[1]!))];
      for (const noun of nouns) for (const x of figure.amounts) this.counts.add(`${x.value} ${noun}`);
    }
    for (const m of text.matchAll(/\b(\d+) (?:out )?of (?:the |our )?(\d+)\b/gi)) this.fractions.push([Number(m[1]), Number(m[2])]);
    for (const m of text.matchAll(new RegExp(`\\b(${DIGIT_WORDS.join("|")})(?=\\s)`, "gi"))) {
      const noun = COUNTED.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 60));
      if (noun) this.counts.add(`${DIGIT_WORDS.indexOf(m[1]!.toLowerCase())} ${stem(noun[1]!)}`);
    }
  }

  has(figure: Figure): boolean {
    if (figure.noun && figure.kind !== "fraction") return figure.amounts.every((a) => this.counts.has(`${a.value} ${figure.noun}`));
    const [a, b] = figure.amounts;
    if (figure.kind === "fraction" && this.fractions.some(([x, y]) => x === a!.value && y === b!.value)) return true;
    return figure.amounts.every((x) => this.hasAmount(x));
  }

  private hasAmount(wanted: Amount): boolean {
    const rounds = (n: number) => Math.abs(n - wanted.value) < wanted.step / 1e6 || Math.abs(Math.round(n / wanted.step) * wanted.step - wanted.value) < wanted.step / 1e6;
    const same = (unit: Unit) => unit === wanted.unit || (unit === "" && wanted.unit === "money") || (unit === "money" && wanted.unit === "");
    if (this.amounts.some((s) => same(s.unit) && s.step <= wanted.step && rounds(s.value))) return true;
    if (wanted.unit !== "%") return false;
    return this.amounts.some((s) => s.unit === "" && s.step < 1 && s.value > 0 && s.value < 1 && rounds(s.value * 100)) || this.fractions.some(([x, y]) => y > 0 && x <= y && rounds((x / y) * 100));
  }
}

/** A JSON number has no unit of its own, so its key gives it: open_rate_pct 41.2, p95_ms 37. */
function unitOfKey(key: string, amount: Amount): Unit {
  if (/(?:^|[^a-z])(?:pct|percent|percentage)(?:[^a-z]|$)/i.test(key)) return "%";
  if (amount.value > 1 && /(?:^|[^a-z])(?:rate|share|ctr)(?:[^a-z]|$)/i.test(key)) return "%";
  return /(?:^|[^a-z])(?:ms|millis|latency)(?:[^a-z]|$)/i.test(key) ? "ms" : "";
}
