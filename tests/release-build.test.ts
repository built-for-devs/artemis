// A release runs only code that `npm run build` made from the commit it records. Fake compiler and
// harness; nothing is spawned but git and node.
import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { main, type ProgramDeps } from "../src/program.ts";
import { assertBuilt, runningDist, sourceAt, sourceOnDisk, STAMP_FILE, writeStamp } from "../src/release/build.ts";
import { checkedJournal, memoryJournal } from "../src/release/journal.ts";
import { GATED_FILES, makeRepo, stubFingerprinter } from "./release-repo.ts";

const SOURCE = "src/eval/index.ts";
const REPO = join(import.meta.dirname, "..");

function world() {
  const repo = makeRepo({ ...GATED_FILES, ".gitignore": "dist/\n", "tsconfig.json": "{}\n", "tsconfig.build.json": "{}\n" });
  const dist = join(repo.dir, "dist");
  const compile = (text = "built\n"): void => {
    mkdirSync(join(dist, "src"), { recursive: true });
    writeFileSync(join(dist, "src", "cli.js"), text);
  };
  const build = (): void => {
    compile();
    writeStamp(dist, sourceOnDisk(repo.dir));
  };
  const check = (): void => assertBuilt(dist, repo.git, repo.git.head());
  return { repo, dist, compile, build, check };
}

describe("the build stamp", () => {
  let w: ReturnType<typeof world>;
  beforeEach(() => {
    w = world();
  });

  it("accepts a build of the commit, and one of a later commit with the same source", () => {
    w.build();
    expect(sourceOnDisk(w.repo.dir)).toBe(sourceAt(w.repo.git, w.repo.first));
    expect(w.check).not.toThrow();
    w.repo.commit({ "README.md": "# new\n", "skills/alpha/notes.md": "x\n" });
    expect(w.check).not.toThrow();
  });

  it("refuses a missing or unreadable stamp", () => {
    w.compile();
    expect(w.check).toThrow(/no build stamp.*run npm run build/);
    for (const text of ["not json", "null"]) {
      writeFileSync(join(w.dist, STAMP_FILE), text);
      expect(w.check).toThrow(/no build stamp/);
    }
  });

  it.each([SOURCE, "scripts/claude-code-eval/run.ts", "tsconfig.build.json"])("refuses a build from before a commit that changed %s", (path) => {
    w.build();
    w.repo.commit({ [path]: "// changed\n" });
    expect(w.check).toThrow(/not built from [0-9a-f]{7}.*run npm run build/);
    w.build();
    expect(w.check).not.toThrow();
  });

  it("refuses a build with uncommitted edits, also once they are taken back", () => {
    writeFileSync(join(w.repo.dir, SOURCE), "// edited\n");
    w.build();
    execFileSync("git", ["checkout", "-q", "--", "src"], { cwd: w.repo.dir });
    expect(w.check).toThrow(/not built from/);
    writeFileSync(join(w.repo.dir, "src", "extra.ts"), "// untracked\n");
    w.build();
    expect(w.check).toThrow(/not built from/);
  });

  it("refuses output that a plain tsc or a person changed after the build", () => {
    w.build();
    w.compile("other code\n");
    expect(w.check).toThrow(/dist\/ changed after it was built/);
  });

  it("checks nothing when the code runs from source", () => {
    expect(runningDist()).toBeNull();
    expect(runningDist(pathToFileURL(join(w.dist, "src", "release", "build.js")).href)).toBe(w.dist);
    expect(() => assertBuilt(null, w.repo.git, w.repo.first)).not.toThrow();
  });
});

describe("artemis release", { timeout: 60_000 }, () => {
  const cli = (w: ReturnType<typeof world>) => {
    const lines: string[] = [];
    const sealed = join(mkdtempSync(join(tmpdir(), "artemis-sealed-")), "cases.json");
    writeFileSync(sealed, JSON.stringify([{ skill: "alpha", prompt: "p", assertions: ["a"] }]));
    let ran = 0;
    const deps: ProgramDeps = {
      out: (l) => lines.push(l), root: w.repo.dir, git: w.repo.git, dist: w.dist, env: { ARTEMIS_SEALED_CASES: sealed }, detectClaude: () => ({ signedIn: true, planBilling: true }), fingerprinter: stubFingerprinter(w.repo),
      claudeCode: () => async () => {
        ran += 1;
        throw new Error("ran");
      },
    };
    return { lines, ran: () => ran, run: (...args: string[]) => main(["release", ...args, "--yes"], deps) };
  };

  it.each([[["--full"]], [["--runs-only", "--skills", "alpha"]]])("%j refuses an unstamped build before anything runs, and starts on a stamped one", async (args) => {
    const w = world();
    w.compile();
    const { lines, ran, run } = cli(w);
    expect(await run(...args)).toBe(1);
    expect(lines.at(-1)).toMatch(/run npm run build/);
    expect(ran()).toBe(0);
    w.build();
    await run(...args);
    expect(ran()).toBeGreaterThan(0);
  });

  it("--plan needs no stamp", async () => {
    const { run } = cli(world());
    expect(await run("--plan", "--full")).not.toBe(1);
  });
});

describe("npm run build", { timeout: 60_000 }, () => {
  /** A copy of the build script in a small repo, with `tsc` on the PATH replaced by this script. */
  const build = (tsc: string) => {
    const w = world();
    for (const path of ["scripts/build.mjs", "src/release/build.ts", "src/errors.ts"]) cpSync(join(REPO, path), join(w.repo.dir, path));
    w.repo.commit({});
    const bin = mkdtempSync(join(tmpdir(), "artemis-tsc-"));
    writeFileSync(join(bin, "tsc"), `#!/bin/sh\n${tsc}\n`);
    chmodSync(join(bin, "tsc"), 0o755);
    const run = (): string | null => {
      try {
        execFileSync(process.execPath, ["--experimental-strip-types", "scripts/build.mjs"], { cwd: w.repo.dir, stdio: "pipe", env: { ...process.env, PATH: `${bin}${delimiter}${process.env["PATH"]}` } });
        return null;
      } catch (err) {
        return String((err as { stderr?: unknown }).stderr);
      }
    };
    return { w, run };
  };

  it("compiles and stamps", () => {
    const { w, run } = build("mkdir -p dist/src && echo built > dist/src/cli.js");
    expect(run()).toBeNull();
    expect(w.check).not.toThrow();
  });

  it("leaves no stamp when the compile fails or the source changes meanwhile", () => {
    for (const script of ["exit 2", `mkdir -p dist && echo '// edit' >> ${SOURCE}`]) {
      const { w, run } = build(script);
      w.build();
      expect(run()).not.toBeNull();
      expect(w.check).toThrow(/no build stamp/);
      rmSync(w.repo.dir, { recursive: true, force: true });
    }
  });
});

describe("a build that changes while a release runs", () => {
  it("saves no result made after the change", () => {
    const { compile, build, check } = world();
    build();
    const journal = memoryJournal();
    const checked = checkedJournal(journal, check);
    const saved = { sha: "a".repeat(40), runs: { "1": "+" } } as unknown as Parameters<typeof checked.put>[1];
    checked.put("1".repeat(64), saved);
    compile("other\n");
    expect(() => checked.put("2".repeat(64), saved)).toThrow(/dist\/ changed after it was built/);
    expect(journal.get("2".repeat(64))).toEqual([]);
  });
});
