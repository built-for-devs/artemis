#!/usr/bin/env node
// artemis: eval, release, release status, approve. See docs/RELEASING.md.
import { main } from "./program.ts";

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
