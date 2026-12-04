// The Claude Code half of the fingerprint probe. The Claude Code harness (scripts/claude-code-eval)
// builds a workspace per case, serves every fake-Quiver tool over stdio to `claude -p`, and lets
// the skill read the catalog. The probe hashes what it can build without the CLI:
//
// - Every fake-Quiver tool (the whole stdio list, not only the gateway's scopes): its definition,
//   what it returns for the canned inputs, and the writes it makes. The same for every skill.
// - Per case: the workspace prepare() builds (base fixture, shipped rubrics, synthesised context
//   from the cache, the case's overlay, Treg and source servers), the prompt, and the system prompt.
//
// Rubrics and the skill template are counted only where a skill can observe them, by this rule:
// - a skill sees the shipped rubrics whose output_type it declares in `artemis-output-type`;
// - a skill that reads rubrics generically sees every shipped rubric and the template's rubric. It
//   reads them generically when `artemis-pulls` lists rubrics, or its SKILL.md, references or
//   evals mention "shipped rubrics" or another skill's shipped rubric (today: rubric, onboarding,
//   context-health, team-reference, teammate-onboarding);
// - a skill whose SKILL.md, references or evals name `skills/_template` sees the whole template
//   (today: rubric, skillify).
// Claude Code may also Read any catalog file and lists every skill's description; those are not
// counted (see docs/RELEASING.md).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { byToolOrder, firstInputs, matchingInputs, type Seen } from "./inputs.ts";
import { contractList, sha, treeHash, unrooted } from "./util.ts";

type Row = Record<string, unknown>;
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

const GENERIC_RUBRICS = /shipped rubrics|skill'?s'? shipped rubric/i;
const TEMPLATE = /skills\/_template\b/;

interface Harness {
  run: Any;
  workspace: Any;
  quiver: Any;
  evals: Any;
}

async function load(root: string): Promise<Harness | null> {
  const at = (p: string): string => pathToFileURL(join(root, p)).href;
  try {
    return {
      run: await import(at("scripts/claude-code-eval/run.ts")),
      workspace: await import(at("src/eval/fake-quiver-workspace.ts")),
      quiver: await import(at("src/eval/fake-quiver.ts")),
      evals: await import(at("src/eval/index.ts")),
    };
  } catch {
    return null;
  }
}

/** The text of a skill's SKILL.md, references and evals, for the mention rules. */
function skillText(root: string, skill: string): { md: string; all: string } {
  const dir = join(root, "skills", skill);
  const read = (p: string): string => (existsSync(p) ? readFileSync(p, "utf8") : "");
  const md = read(join(dir, "SKILL.md"));
  const files = ["references", "evals"].flatMap((sub) => (existsSync(join(dir, sub)) ? readdirSync(join(dir, sub)).filter((f) => /\.(md|json)$/.test(f)).map((f) => join(dir, sub, f)) : []));
  return { md, all: [md, ...files.map(read)].join("\n") };
}

export interface ClaudeCodeProbe {
  /** The same for every skill: every fake-Quiver tool's definition, results and writes. */
  shared: string;
  /** One skill's part: its cases' workspaces, prompts and the rubrics and template it can observe. */
  skill(skill: string): Promise<string>;
}

/** Calls every stdio tool with the canned inputs, in one fake Quiver over the base fixture. */
async function toolRun(h: Harness, fixtureDir: string): Promise<string> {
  const fake = new h.quiver.FakeQuiver(h.workspace.loadFixtureWorkspace(fixtureDir));
  const tools = fake.listTools() as { name: string; description: string; inputSchema: Row }[];
  const seen: Seen[] = [];
  const call = async (name: string, input: Row): Promise<void> => {
    let res: { isError: boolean; text: string };
    try {
      res = await fake.callTool(name, input);
    } catch (err) {
      res = { isError: true, text: err instanceof Error ? err.message : String(err) };
    }
    seen.push({ name, output: unrooted(res.text), isError: res.isError });
  };
  for (const tool of byToolOrder(tools)) {
    for (const input of firstInputs(tool, seen, [])) await call(tool.name, input);
    for (const input of matchingInputs(tool, seen)) await call(tool.name, input);
  }
  return sha({ tools, seen, writes: fake.writes });
}

export async function claudeCodeProbe(root: string, fixtureDir: string, models: { draft: string; judge: string }): Promise<ClaudeCodeProbe | null> {
  const h = await load(root);
  if (!h) return null;
  const shared = await toolRun(h, fixtureDir);
  const base = h.workspace.loadFixtureWorkspace(fixtureDir);
  const shipped = h.workspace.loadShippedRubrics(root) as Row[];
  const templateRubrics = treeHash(join(root, "skills", "_template", "references"), (p) => p.endsWith("-rubric.md"));
  const template = treeHash(join(root, "skills", "_template"));
  const opts = h.run.defaultOptions({ pluginDir: root, fixtureDir, synth: "cache", model: models.draft, graderModel: models.judge });
  const skill = async (name: string): Promise<string> => {
    const { md, all } = skillText(root, name);
    const generic = contractList(md, "artemis-pulls").includes("rubrics") || GENERIC_RUBRICS.test(all);
    const own = new Set(contractList(md, "artemis-output-type"));
    const seenRubrics = generic ? shipped : shipped.filter((r) => own.has(String(r["output_type"]).toLowerCase()));
    const cases = existsSync(join(root, "skills", name, "evals", "evals.json")) ? (h.evals.loadEvalCases(join(root, "skills", name)) as Row[]) : [];
    const perCase: unknown[] = [];
    for (const c of cases) {
      try {
        const prep = await h.run.prepare(name, c, opts, base, seenRubrics);
        perCase.push({ workspace: unrooted(JSON.stringify(prep.workspace)), prompt: prep.prompt, treg: prep.treg, sources: prep.sources, overlay: prep.overlay, synth: prep.synth, system: h.run.runSystemPrompt(name, prep.treg, prep.sources) });
      } catch (err) {
        perCase.push({ error: unrooted(err instanceof Error ? err.message : String(err)) });
      }
    }
    return sha({ perCase, models, templateRubrics: generic ? templateRubrics : "", template: TEMPLATE.test(all) ? template : "" });
  };
  return { shared, skill };
}
