// Structural checks for every skill and adapter. Exits non-zero on any problem.
// Run: npm run check
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { ROOT, loadAll, frontmatter } from "./lib.mjs";
// Type-stripped TypeScript: Node 22.18+ runs it without a flag (package.json engines).
import { outputTypeProblems, templateTitlePrefix, titlePrefixesFor } from "./output-type-rule.ts";

const CONTRACT = [
  "artemis-inputs", "artemis-reads", "artemis-pulls", "artemis-writes",
  "artemis-adapters", "artemis-output-type", "artemis-public", "artemis-decision",
];
const ADAPTER_KEYS = ["artemis-adapter-category", "artemis-adapter-tool", "artemis-adapter-operations", "artemis-adapter-connector"];
const ALLOWED_TOP = new Set(["name", "description", "metadata"]);
const FORBIDDEN_CALLS = /\b(apply_context_update|action_proposal|restore_context_version)\s*\(/;
// Upstream repos a vendored skill may name in artemis-source, and the license file kept at the root for each.
const UPSTREAM_LICENSES = {
  "coreyhaines31/marketingskills": "LICENSE.marketingskills",
  "coreyhaines31/makerskills": "LICENSE.makerskills",
};
// Built for Devs' own repos: synced by artemis-source alone, with no license file or license key.
const OWNED_SOURCES = new Set(["tessak22/devrel-growth-advisor", "built-for-devs/dev-trace-skill"]);
// Skills that must ship a schedule recipe (skills/<name>/schedule.md).
const SCHEDULED = ["weekly-report", "daily-review", "listening", "ai-visibility", "content-recycle", "decisions"];
const CADENCES = new Set(["hourly", "daily", "weekly", "weekdays"]);
const SCHEDULE_SECTIONS = ["## Cadence", "## Prompt", "## Unattended rule", "## Limits"];
const TIMING_WORDS = /\b(soon|later|for now|phase \d|in a future)\b/i;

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
  if (meta["artemis-source"] !== undefined) {
    const repo = String(meta["artemis-source"]).split(" ")[0];
    const license = UPSTREAM_LICENSES[repo];
    if (OWNED_SOURCES.has(repo)) {
      if (meta["artemis-license"] !== undefined) problems.push(`skills/${skill.name}: ${repo} is Built for Devs' own; keep only artemis-source`);
    } else if (!license) problems.push(`skills/${skill.name}: artemis-source names ${repo}, which has no entry in UPSTREAM_LICENSES`);
    else if (!existsSync(join(ROOT, license))) problems.push(`skills/${skill.name}: ${license} is missing at the repo root`);
    if (!OWNED_SOURCES.has(repo) && typeof meta["artemis-license"] !== "string") problems.push(`skills/${skill.name}: vendored skill without metadata.artemis-license`);
  }
  if (existsSync(join(dir, "schedule.md"))) checkSchedule(skill.name, join(dir, "schedule.md"));
  const refs = existsSync(join(dir, "references")) ? readdirSync(join(dir, "references")) : [];
  if (!refs.some((f) => f.endsWith("template.md"))) problems.push(`skills/${skill.name}: no template`);
  if (!refs.some((f) => f.startsWith("example-"))) problems.push(`skills/${skill.name}: no example (references/example-*.md, the only files Quiver treats as examples)`);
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
  // Each output type's template as Quiver resolves it: <type>-template.md, else the template paired with
  // the rubric that declares the type. Its title block prefix tells the rule which type a titled save is.
  const titlePrefixes = {};
  for (const type of outputTypes) {
    const rubric = refs.filter((f) => f.endsWith("-rubric.md")).find((_, k) => rubricTypes[k] === type);
    const file = refs.includes(`${type}-template.md`) ? `${type}-template.md` : rubric?.replace(/-rubric\.md$/, "-template.md");
    const prefix = file && refs.includes(file) ? templateTitlePrefix(readFileSync(join(dir, "references", file), "utf8")) : null;
    if (prefix) titlePrefixes[type] = prefix;
  }
  for (const problem of outputTypeProblems(skill.body, outputTypes, { titlePrefixes: titlePrefixesFor(skill.name, titlePrefixes) })) problems.push(`skills/${skill.name}: ${problem}`);
  const evals = json(join(dir, "evals", "evals.json"));
  const overrides = existsSync(join(dir, "evals", "quiver-overrides.json")) ? json(join(dir, "evals", "quiver-overrides.json")) : null;
  const count = (evals?.evals?.length ?? 0) + (overrides?.new?.length ?? 0);
  if (count < 3) problems.push(`skills/${skill.name}: ${count} evals, at least 3 required`);
  const fixtures = join(dir, "evals", "fixtures");
  if (existsSync(fixtures)) for (const f of readdirSync(fixtures)) json(join(fixtures, f));
}

for (const name of SCHEDULED) {
  if (!existsSync(join(ROOT, "skills", name, "schedule.md"))) problems.push(`skills/${name}: no schedule.md (a schedulable skill ships a schedule recipe)`);
}

/** A schedule recipe: frontmatter naming the skill and a cadence Claude scheduled tasks accept, the four sections, and a prompt that loads the skill and closes the run. */
function checkSchedule(name, path) {
  const where = `skills/${name}/schedule.md`;
  let parsed;
  try {
    parsed = frontmatter(path);
  } catch (err) {
    return problems.push(`${where}: ${err.message}`);
  }
  const { data, body } = parsed;
  if (data.skill !== name) problems.push(`${where}: skill "${data.skill}" does not match the folder`);
  if (!CADENCES.has(data.cadence)) problems.push(`${where}: cadence "${data.cadence}" is not one of ${[...CADENCES].join(", ")}`);
  if (data.host !== "scheduled") problems.push(`${where}: host must be "scheduled"`);
  for (const heading of SCHEDULE_SECTIONS) if (!body.includes(`\n${heading}\n`)) problems.push(`${where}: no "${heading}" section`);
  const prompt = /## Prompt\n[\s\S]*?```text\n([\s\S]*?)```/.exec(body)?.[1] ?? "";
  if (!prompt) problems.push(`${where}: the Prompt section has no \`\`\`text block`);
  if (!prompt.includes(`get_skill(name: "${name}", host: "scheduled")`)) problems.push(`${where}: the prompt does not load the skill with get_skill(name: "${name}", host: "scheduled")`);
  if (!prompt.includes("run_finished")) problems.push(`${where}: the prompt does not finish with run_finished`);
  if (!/carry nothing out/i.test(prompt)) problems.push(`${where}: the prompt does not state the unattended rule (carry nothing out)`);
  const limits = body.split("## Limits")[1] ?? "";
  for (const limit of ["one run per hour", "300 seconds", "150,000 characters"]) {
    if (!limits.includes(limit)) problems.push(`${where}: Limits does not state "${limit}"`);
  }
  if (TIMING_WORDS.test(body)) problems.push(`${where}: timing language ("${TIMING_WORDS.exec(body)[0]}")`);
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

for (const file of [".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "connectors/quiver.json", "package.json", "scripts/skill-groups.json"]) {
  json(join(ROOT, file));
}

// The plugin is a thin shim: skills, adapters and the one fixed Quiver endpoint, no hooks.
const QUIVER_MCP = "https://www.quivergtm.dev/api/mcp";
const plugin = json(join(ROOT, ".claude-plugin/plugin.json"));
if (plugin?.hooks) problems.push(".claude-plugin/plugin.json: the plugin ships no hooks");
const servers = json(join(ROOT, "connectors/quiver.json"));
if (servers && (Object.keys(servers).join() !== "quiver" || servers.quiver?.url !== QUIVER_MCP)) {
  problems.push(`connectors/quiver.json: must hold exactly one server, quiver, at ${QUIVER_MCP}`);
}

// Every skill sits in a catalog section.
const groups = json(join(ROOT, "scripts/skill-groups.json"));
for (const skill of skills) {
  if (skill.name !== "conventions" && groups && !groups.skills?.[skill.name]) problems.push(`skills/${skill.name}: not in scripts/skill-groups.json`);
}

// Every relative markdown link in skills/ and adapters/ resolves to a file. Links outside code,
// not web URLs, mail links, anchors or site paths starting with "/" (those name pages on the
// product's own site in examples).
function markdownFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) markdownFiles(path, out);
    else if (name.endsWith(".md")) out.push(path);
  }
  return out;
}
for (const top of ["skills", "adapters"]) {
  for (const file of markdownFiles(join(ROOT, top))) {
    const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    for (const [, target] of text.matchAll(/\[[^\]\n]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) continue;
      const path = decodeURI(target.split("#")[0]);
      if (!existsSync(resolve(dirname(file), path))) problems.push(`${file.slice(ROOT.length)}: link to ${target}, which does not exist`);
    }
  }
}

// No em dashes in Artemis-owned text. Owned: every skill and adapter without a third-party
// artemis-source; inside a vendored skill, every file whose git blob id does not match upstream at
// the pinned commit (scripts/upstream-files.json), so a changed upstream file counts as owned, plus
// SKILL.md's Intake and Output sections, which Artemis rewrote. Upstream text Artemis moved into
// its own file is listed under "relocated" with its blob id and is exempt only while unchanged.
// Markdown and JSON are both scanned; fixtures/ is Artemis-owned throughout.
// A vendored skill from an upstream that ships evals must have its evals.json in the manifest, and
// that evals.json must be byte-identical to upstream (changes go in evals/quiver-overrides.json).
const UPSTREAM = json(join(ROOT, "scripts/upstream-files.json")) ?? {};
const RELOCATED = UPSTREAM.relocated ?? {};
const blobId = (buf) => createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
function ownedSections(body) {
  const heads = [...body.matchAll(/^## (.+)$/gm)];
  return heads
    .map((h, i) => (/^(Intake|Output)\b/.test(h[1]) ? body.slice(h.index, heads[i + 1]?.index ?? body.length) : ""))
    .join("\n");
}
function textFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) textFiles(path, out);
    else if (/\.(md|json)$/.test(name)) out.push(path);
  }
  return out;
}
const EM = "\u2014";
const CLAIMED = new Map();
function textFilesAll(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) textFilesAll(path, out);
    else out.push(path);
  }
  return out;
}
for (const item of [...skills, ...adapters]) {
  if (item.error) continue;
  const dir = join(ROOT, item.dir, item.name);
  const [repo, path] = String(item.data.metadata?.["artemis-source"] ?? "").split(" ");
  const upstream = UPSTREAM_LICENSES[repo] ? UPSTREAM[repo]?.files ?? {} : null;
  // A release never runs a skill from an upstream that tests it (release-gate/gate.json), so the
  // claim must hold: the upstream really has that skill at the pinned commit.
  if (upstream && item.dir === "skills") {
    if (!upstream[`${path}/SKILL.md`]) problems.push(`${item.dir}/${item.name}: artemis-source names ${repo} ${path}, which has no SKILL.md in scripts/upstream-files.json`);
    else {
      // Tied by content: a file other than SKILL.md byte-identical to upstream, or, when upstream
      // ships only SKILL.md, the upstream skill's own name. One upstream skill, one of ours.
      const others = Object.keys(upstream).filter((k) => k.startsWith(`${path}/`) && k !== `${path}/SKILL.md`);
      const tied = others.length
        ? textFilesAll(dir).some((f) => f !== join(dir, "SKILL.md") && upstream[`${path}/${f.slice(dir.length + 1)}`] === blobId(readFileSync(f)))
        : path.split("/").pop() === item.name;
      if (!tied) problems.push(`${item.dir}/${item.name}: nothing ties it to ${repo} ${path}: no file matches upstream byte for byte${others.length ? "" : ", and its name is not the upstream skill's"}`);
      const key = `${repo} ${path}`;
      if (CLAIMED.has(key)) problems.push(`${item.dir}/${item.name}: ${key} is already vendored as skills/${CLAIMED.get(key)}`);
      else CLAIMED.set(key, item.name);
    }
  }
  if (upstream && UPSTREAM[repo]?.ships_evals) {
    const want = upstream[`${path}/evals/evals.json`];
    const file = join(dir, "evals", "evals.json");
    if (!want) problems.push(`${item.dir}/${item.name}: no upstream evals.json for ${path} in scripts/upstream-files.json`);
    else if (!existsSync(file) || blobId(readFileSync(file)) !== want) {
      problems.push(`${item.dir}/${item.name}/evals/evals.json: differs from ${repo} ${path}/evals/evals.json at the pinned commit; put changes in evals/quiver-overrides.json`);
    }
  }
  for (const file of textFiles(dir)) {
    const rel = file.slice(dir.length + 1);
    const buf = readFileSync(file);
    let text = buf.toString("utf8");
    if (upstream) {
      const id = blobId(buf);
      if (rel === "SKILL.md") text = ownedSections(text);
      else if (upstream[`${path}/${rel}`] === id || RELOCATED[`${item.dir}/${item.name}/${rel}`] === id) continue;
    }
    if (text.includes(EM)) problems.push(`${file.slice(ROOT.length)}: em dash in Artemis-owned text`);
  }
}
for (const file of existsSync(join(ROOT, "fixtures")) ? textFiles(join(ROOT, "fixtures")) : []) {
  if (readFileSync(file, "utf8").includes(EM)) problems.push(`${file.slice(ROOT.length)}: em dash in Artemis-owned text`);
}

// The release gate's data (release-gate/): the fixed sample, and which checks are safety checks. A
// check that reads like one must be marked, or carry a reviewed reason why it is not.
{
  const { checksAt, SAFETY_DIR, GATE_FILE, sourceRepo } = await import("../src/release/gate.ts");
  const { gateProblems, kindsIn, safetyProblems } = await import("../src/release/safety-lint.ts");
  const read = (path) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : null);
  const names = new Set(skills.map((s) => s.name).filter((n) => n !== "conventions" && n !== "_template"));
  for (const name of names) {
    try {
      // The working tree stands in for a commit.
      problems.push(...safetyProblems(name, checksAt({ show: (_rev, path) => read(path) }, "", name) ?? {}, read(`${SAFETY_DIR}/${name}.json`)));
    } catch (err) {
      problems.push(err.message);
    }
  }
  for (const f of existsSync(join(ROOT, SAFETY_DIR)) ? readdirSync(join(ROOT, SAFETY_DIR)) : []) {
    if (!f.endsWith(".json") || !names.has(f.slice(0, -".json".length))) problems.push(`${SAFETY_DIR}/${f}: no such skill`);
  }
  let tested = [];
  try {
    tested = JSON.parse(read(GATE_FILE) ?? "{}").upstream_tested ?? [];
  } catch {
    // gateProblems reports a gate file that is not JSON.
  }
  const isUpstream = (name) => tested.includes(sourceRepo(read(`skills/${name}/SKILL.md`) ?? "") ?? "");
  problems.push(...gateProblems(read(GATE_FILE), names, (name) => kindsIn(read(`${SAFETY_DIR}/${name}.json`), name), (name) => /"reviewed": true/.test(read(`${SAFETY_DIR}/${name}.json`) ?? ""), isUpstream));
}

// Release records: one JSON file per commit, named by its full sha (see docs/RELEASING.md). Every
// record must meet the release rules (src/release/rules.ts); an approved record must also pass
// `artemis verify`: approval for the same sha, and tree ids matching that commit in this clone.
// A bootstrap base (`artemis approve-base`) must match its commit's trees; it never verifies as a
// release. A changed-only record's verify also checks its base chain.
if (existsSync(join(ROOT, "releases"))) {
  const { recordProblems } = await import("../src/release/rules.ts");
  const { verify, verifyBootstrapBase } = await import("../src/release/verify.ts");
  const { realGit } = await import("../src/release/git.ts");
  const { worktreeFingerprinter } = await import("../src/release/fingerprint.ts");
  // <sha>.reused.json says which commit a record's runs came from; it is not a record.
  const { REUSED_FILE } = await import("../src/release/reused.ts");
  const fingerprinter = worktreeFingerprinter(ROOT);
  for (const f of readdirSync(join(ROOT, "releases")).filter((f) => f.endsWith(".json") && !REUSED_FILE.test(f))) {
    const record = json(join(ROOT, "releases", f));
    if (!record) continue;
    const fileSha = f.slice(0, -".json".length);
    const broken = recordProblems(record, fileSha);
    for (const p of broken) problems.push(`releases/${f}: ${p}`);
    if (record.approval && broken.length === 0) {
      const dir = join(ROOT, "releases");
      // Fingerprints are recomputed with the probe that took them, so a newer probe never fails an older record.
      const verdict = record.kind === "bootstrap-base" ? verifyBootstrapBase(dir, fileSha, realGit(ROOT), fingerprinter) : verify(dir, fileSha, realGit(ROOT), undefined, fingerprinter);
      for (const p of verdict.problems) problems.push(`releases/${f}: artemis verify: ${p}`);
      for (const n of verdict.notes ?? []) console.log(`releases/${f}: note: ${n}`);
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  console.error(`\n${problems.length} problem(s).`);
  process.exit(1);
}
console.log(`ok: ${skills.length} skills, ${adapters.length} adapters across ${operations.size} categories`);
