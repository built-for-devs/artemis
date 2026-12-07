// The checks Quiver Hosted makes when a skill's deliverable is saved, read from this repo's skills: which
// output types exist, and which template sections the saved content must have as headings.
//
// Required: each `## ` section of the template that has a **Purpose** line, except the title block and a
// section that may be left out. A section may be left out when its heading says so ("(optional)", "(deep
// only)", "(partner mode)"), names a part the template defines ("the playbook (sections P1 and P2)"), or
// when its Purpose or Voice notes say to omit it. "A (x mode) or B (y mode)" needs one of the two.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { resolvePluginPaths, splitList } from "../skills/loader.ts";

export interface CatalogSkill {
  name: string;
  outputTypes: string[];
  /** Output type → its template's text. */
  templates: Map<string, string>;
  /** Output type → the shipped rubric's lines. */
  lines: Map<string, { high: number; low: number }>;
}

interface Section {
  title: string;
  body: string;
}

const CONDITION = /\([^)]*\b(?:optional|only|mode|if|when|unless|omit|applicable)\b[^)]*\)/i;
const LEFT_OUT = /^(?:leave (?:(?:the|this) section |it )?out\b(?! (?:any|nothing|the table))|omit(?:ted)?\b(?! any)|(?:(?:the|this) )?section (?:is optional|(?:can|may) be (?:left out|omitted|skipped)))/;
const ONLY_WHEN = /^only (?:when|if)\b/;
const SECTION_REFS = String.raw`sections?\s+[a-z]?\d+(?:\s*(?:,|and|to|-|–)\s*[a-z]?\d+)*`;
const PART_NAMES = [new RegExp(String.raw`\b([a-z]{4,})\s*\(${SECTION_REFS}\s*\)`, "g"), new RegExp(String.raw`\b${SECTION_REFS}\s+(?:are|is)\s+(?:the\s+)?([a-z]{4,})\b`, "g")];
const COMMON_WORDS = new Set(["with", "from", "this", "that", "into", "each", "section", "sections"]);

const unfenced = (md: string): string => md.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");

/** A heading without its number, case, punctuation or spacing. */
function bare(heading: string): string {
  return heading
    .replace(/^\s*section\s+\d+\s*[—–:-]\s*/i, "")
    .replace(/^\s*(?:\d+[a-z]?|[a-z])[.)]\s+/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

const headingsOf = (content: string): string[] => [...unfenced(content).matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)].map((m) => bare(m[1]!));

function sectionsOf(template: string): { preamble: string; sections: Section[] } {
  const [preamble = "", ...parts] = unfenced(template).replace(/^#\s.*$/gm, "").split(/^##\s+/m);
  return {
    preamble,
    sections: parts.map((p) => {
      const end = p.indexOf("\n");
      const title = (end < 0 ? p : p.slice(0, end)).replace(/\s*#*\s*$/, "").trim();
      return { title, body: end < 0 ? "" : p.slice(end + 1) };
    }),
  };
}

const field = (s: Section, name: string): string[] => [...s.body.matchAll(new RegExp(String.raw`^\s*[-*]?\s*\*\*${name}:?\*\*:?[ \t]*(.*)$`, "gim"))].map((m) => m[1]!);

const clausesOf = (texts: string[]): string[] =>
  texts.flatMap((t) => t.split(/[.;]\s+|[.;]$/)).map((c) => c.trim().toLowerCase().replace(/^["'`]+/, "")).filter(Boolean);

function wordsInParentheses(title: string): string[] {
  const inner = /\(([^)]*)\)/.exec(title)?.[1] ?? "";
  return (inner.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !COMMON_WORDS.has(w));
}

/** "A or B" as [A, B]. An "or" inside parentheses does not split. */
function eitherOf(title: string): string[] {
  const held: string[] = [];
  const masked = title.replace(/\([^)]*\)/g, (p) => `\u0000${held.push(p) - 1}\u0000`);
  return masked.split(/\s+or\s+/i).map((p) => p.replace(/\u0000(\d+)\u0000/g, (_, i: string) => held[Number(i)]!).trim()).filter(Boolean);
}

const isModePair = (title: string): boolean => eitherOf(title).length > 1 && eitherOf(title).every((t) => CONDITION.test(t));

function mayBeLeftOut(s: Section, partNames: Set<string>): boolean {
  if (isModePair(s.title)) return false;
  if (CONDITION.test(s.title) || wordsInParentheses(s.title).some((w) => partNames.has(w))) return true;
  const purpose = clausesOf(field(s, "Purpose"));
  return purpose.some((c) => ONLY_WHEN.test(c) || LEFT_OUT.test(c)) || clausesOf(field(s, "Voice notes")).some((c) => LEFT_OUT.test(c));
}

/** The headings that satisfy a section: its title, either side of an "or", and any heading its Structure line names. */
function accepted(s: Section): string[] {
  const titles = eitherOf(s.title).flatMap((t) => (isModePair(s.title) ? [t, t.replace(/\([^)]*\)/g, " ")] : [t]));
  const named = field(s, "Structure").flatMap((t) => [...t.matchAll(/`#{1,6}\s+([^`]+?)\s*`/g)].map((m) => m[1]!));
  return [...titles, ...named].map(bare).filter(Boolean);
}

function requiredOf(template: string): Section[] {
  const { preamble, sections } = sectionsOf(template);
  const named = PART_NAMES.flatMap((re) => [...preamble.toLowerCase().matchAll(re)].map((m) => m[1]!)).filter((w) => !COMMON_WORDS.has(w));
  const parts = new Set([...named, ...sections.filter((s) => CONDITION.test(s.title)).flatMap((s) => wordsInParentheses(s.title))]);
  return sections.filter((s) => bare(s.title) !== "titleblock" && /\*\*Purpose:?\*\*/i.test(s.body) && !mayBeLeftOut(s, parts));
}

export const requiredSections = (template: string): string[] => requiredOf(template).map((s) => s.title);

/** The required sections the content has no heading for. */
export function missingSections(template: string, content: string): string[] {
  const have = headingsOf(content);
  return requiredOf(template).filter((s) => !accepted(s).some((a) => have.some((h) => h.startsWith(a)))).map((s) => s.title);
}

function loadSkill(name: string, dir: string): CatalogSkill {
  const skillMd = readFileSync(join(dir, "SKILL.md"), "utf8");
  const metadata = (matter(skillMd).data as Record<string, any>)["metadata"] as Record<string, unknown> | undefined;
  const outputTypes = splitList(metadata?.["artemis-output-type"]);
  const refs = join(dir, "references");
  const files = existsSync(refs) ? readdirSync(refs).filter((f) => f.endsWith(".md")).sort() : [];
  const read = (f: string) => readFileSync(join(refs, f), "utf8");
  const rubrics = files.filter((f) => f.endsWith("-rubric.md")).map((file) => ({ file, data: matter(read(file)).data as Record<string, unknown> }));
  const templates = files.filter((f) => f.endsWith("-template.md"));
  const cited = [...skillMd.matchAll(/references\/([A-Za-z0-9._-]+\.md)/g)].map((m) => m[1]!).find((f) => templates.includes(f));
  const templateFor = (type: string): string | undefined => {
    const paired = rubrics.filter((r) => r.data["output_type"] === type).map((r) => r.file.replace(/-rubric\.md$/, "-template.md"));
    const main = type === outputTypes[0] ? (cited ?? templates[0]) : undefined;
    return [`${type}-template.md`, ...paired].find((f) => templates.includes(f)) ?? main;
  };
  const linesFor = (type: string) => {
    const hit = rubrics.find((r) => r.data["output_type"] === type) ?? rubrics.find((r) => r.file === `${type}-rubric.md`) ?? (rubrics.length === 1 ? rubrics[0] : undefined);
    return hit ? { high: Number(hit.data["high"]), low: Number(hit.data["low"]) } : undefined;
  };
  return {
    name,
    outputTypes,
    templates: new Map(outputTypes.flatMap((t) => (templateFor(t) ? [[t, read(templateFor(t)!)] as const] : []))),
    lines: new Map(outputTypes.flatMap((t) => (linesFor(t) ? [[t, linesFor(t)!] as const] : []))),
  };
}

let cached: CatalogSkill[] | undefined;

/** This repo's skills with their output types, templates and shipped score lines. */
export function catalogSkills(): CatalogSkill[] {
  if (cached) return cached;
  const root = resolvePluginPaths().skills;
  const names = readdirSync(root).sort().filter((n) => !n.startsWith("_") && n !== "conventions" && existsSync(join(root, n, "SKILL.md")));
  cached = names.map((n) => loadSkill(n, join(root, n)));
  return cached;
}
