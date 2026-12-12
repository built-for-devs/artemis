// `npm run build`: compiles the CLI into dist/ and stamps dist/ with what it was built from
// (src/release/build.ts), which `artemis release` checks. npm puts tsc on the PATH.
import { spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sourceOnDisk, STAMP_FILE, writeStamp } from "../src/release/build.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

// No stamp while dist/ is being written, nor after a build that failed.
rmSync(join(dist, STAMP_FILE), { force: true });
const source = sourceOnDisk(root);
const tsc = spawnSync("tsc", ["-p", "tsconfig.build.json"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
if (tsc.error) process.stderr.write(`build: could not run tsc (${tsc.error.message}); run npm ci, then npm run build\n`);
if (tsc.status !== 0) process.exit(tsc.status ?? 1);
if (sourceOnDisk(root) !== source) {
  process.stderr.write("build: the source changed during the build; run npm run build again\n");
  process.exit(1);
}
writeStamp(dist, source);
