// Structural checks for every skill and adapter. Exits non-zero on any problem.
// Run: npm run check
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, loadAll, frontmatter } from "./lib.mjs";

const CONTRACT = [
  "artemis-inputs", "artemis-reads", "artemis-pulls", "artemis-writes",
  "artemis-adapters", "artemis-output-type", "artemis-public", "artemis-decision",
];
const ADAPTER_KEYS = ["artemis-adapter-category", "artemis-adapter-tool", "artemis-adapter-operations", "artemis-adapter-connector"];
const ALLOWED_TOP = new Set(["name", "description", "metadata"]);
const FORBIDDEN_CALLS = /\b(apply_context_update|action_proposal|restore_context_version)\s*\(/;

const problems = [];
const skills = loadAll("skills");
const adapters = loadAll("adapters");
const known = new Set([...skills, ...adapters].map((s) => s.name));

function checkCommon(item) {
  if (item.error) return problems.push(`${item.dir}/${item.name}: ${item.error}`);
  const keys = Object.keys(item.data);
  const extra = keys.filter((k) => !ALLOWED_TOP.has(k));
  if (extra.length) problems.push(`${item.dir}/${item.name}: top-level keys not allowed outside Claude Code: ${extra.join(", ")}`);
  if (item.data.name !== item.name) problems.push(`${item.dir}/${item.name}: name "${item.data.name}" does not match the folder`);
  if (!item.data.description) problems.push(`${item.dir}/${item.name}: no description`);
  for (const [, ref] of item.body.matchAll(/artemis:([a-z0-9-]+)/g)) {
    if (!known.has(ref)) problems.push(`${item.dir}/${item.name}: links to artemis:${ref}, which does not exist`);
  }
  if (item.name !== "conventions" && FORBIDDEN_CALLS.test(item.body.replace(/Never call[^\n]*/g, ""))) {
    problems.push(`${item.dir}/${item.name}: calls a context tool only a person may call`);
  }
}

function json(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    problems.push(`${path.slice(ROOT.length)}: ${err.message}`);
    return null;
  }
}

for (const skill of skills) {
  checkCommon(skill);
  if (skill.error || skill.name === "conventions") continue;
  const meta = skill.data.metadata ?? {};
  for (const key of CONTRACT) {
    if (typeof meta[key] !== "string") problems.push(`skills/${skill.name}: metadata.${key} missing or not a string`);
  }
  const dir = join(ROOT, "skills", skill.name);
  const refs = existsSync(join(dir, "references")) ? readdirSync(join(dir, "references")) : [];
  if (!refs.some((f) => f.endsWith("template.md"))) problems.push(`skills/${skill.name}: no template`);
  if (!refs.some((f) => f.startsWith("example"))) problems.push(`skills/${skill.name}: no example`);
  const outputTypes = String(meta["artemis-output-type"] ?? "none").split(",").map((s) => s.trim()).filter((s) => s && s !== "none");
  const rubricTypes = refs
    .filter((f) => f.endsWith("-rubric.md"))
    .map((f) => {
      // Upstream rubric files without frontmatter (e.g. marketing-plan's current-state rubric) score the company, not an output.
      try {
        return frontmatter(join(dir, "references", f)).data.output_type;
      } catch {
        return undefined;
      }
    });
  for (const type of outputTypes) {
    if (!rubricTypes.includes(type)) problems.push(`skills/${skill.name}: no rubric with output_type ${type}`);
  }
  const evals = json(join(dir, "evals", "evals.json"));
  const overrides = existsSync(join(dir, "evals", "quiver-overrides.json")) ? json(join(dir, "evals", "quiver-overrides.json")) : null;
  const count = (evals?.evals?.length ?? 0) + (overrides?.new?.length ?? 0);
  if (count < 3) problems.push(`skills/${skill.name}: ${count} evals, at least 3 required`);
  const fixtures = join(dir, "evals", "fixtures");
  if (existsSync(fixtures)) for (const f of readdirSync(fixtures)) json(join(fixtures, f));
}

const operations = new Map();
for (const adapter of adapters) {
  checkCommon(adapter);
  if (adapter.error) continue;
  const meta = adapter.data.metadata ?? {};
  for (const key of ADAPTER_KEYS) {
    if (typeof meta[key] !== "string") problems.push(`adapters/${adapter.name}: metadata.${key} missing or not a string`);
  }
  const category = meta["artemis-adapter-category"];
  const ops = meta["artemis-adapter-operations"];
  if (operations.has(category) && operations.get(category) !== ops) {
    problems.push(`adapters/${adapter.name}: operations differ from the rest of the ${category} category`);
  }
  operations.set(category, operations.get(category) ?? ops);
}

for (const file of [".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "connectors/quiver.json", "hooks/session-start.json", "package.json", "scripts/skill-groups.json"]) {
  json(join(ROOT, file));
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`ok: ${skills.length} skills, ${adapters.length} adapters across ${operations.size} categories`);
