# Contributing to Artemis

Thanks for helping. Artemis is a set of skills and adapters, so most contributions are Markdown and JSON, not code.

## Ground rules

Every skill follows [`skills/conventions/SKILL.md`](skills/conventions/SKILL.md). Read it before you write anything. The short version:

- Quiver is the only source of marketing truth. Skills read context, never invent it, and propose context changes instead of applying them.
- Nothing posts, publishes, sends, merges, spends or contacts anyone without a decision a person answered yes.
- Every deliverable has a template, every scored output has a rubric, and every skill has an example and at least three evals.
- Plain words, facts with links, no em dashes, and no timing language ("soon", "later", "for now", "phase").

## Adding or changing a skill

1. Copy [`skills/_template/`](skills/_template/README.md) to `skills/<your-skill>/` and rename `SKILL.template.md` to `SKILL.md`. The folder name is the command: `/artemis:<your-skill>`.
2. Fill the `metadata` contract in the frontmatter. Keep frontmatter to `name`, `description` and `metadata`, with string values only; other keys break loading outside Claude Code.
3. Write the template, rubric (`shipped: true`), example and evals. A skill that makes sense on a schedule also gets a `schedule.md` recipe (copy one from `skills/weekly-report/schedule.md`); `npm run check` validates it.
4. Add the skill to a section in `scripts/skill-groups.json`.
5. Run the checks below.

Vendored third-party skills (from `coreyhaines31/marketingskills` and `coreyhaines31/makerskills`) keep their method text byte-for-byte, name their upstream in `artemis-source` and `artemis-license`, and keep the upstream license at the root as `LICENSE.<upstream>`. Skills and adapters from Built for Devs' own repos (`devrel-growth-advisor`, `enrichment-dev-trace`) carry only `artemis-source` (repo and commit) so they can be resynced: no attribution line, license file or license key. Change only their intake, output and related sections, and add files in `references/`. Upstream eval assertions that conflict with Quiver go in `evals/quiver-overrides.json`, never in `evals.json`.

## Adding an adapter

Copy [`adapters/_template/`](adapters/_template/README.md) to `adapters/<category>-<tool>/`. Implement exactly the operations the category's other adapters implement, cite the vendor's API docs under every call, and keep workspace field names in the Quiver integrations config, not in the adapter.

## Checks

```
npm install
npm test            # structural checks, catalog freshness, typecheck, CLI unit tests
npm run catalog     # regenerate docs/SKILLS.md and docs/ADAPTERS.md after changing skills or adapters
npm run validate    # claude plugin validate . (needs Claude Code)
```

To run a skill's evals, build the CLI and run it with a model key or your Claude login:

```
npm run build
node dist/src/cli.js eval <skill>                        # with ANTHROPIC_API_KEY set
node dist/src/cli.js eval <skill> --harness claude-code  # with your Claude Code login
```

Releases (`artemis release`, `artemis approve <sha> --by <name>`, records in `releases/`) are covered in [docs/RELEASING.md](docs/RELEASING.md).

## Pull requests

Use conventional commit messages (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). Describe what the skill or adapter does, the checks you ran, and eval results for any skill you changed. CI runs `npm test`, the CLI build and the plugin validator on every pull request. Evals and sealed cases run only on a maintainer's machine, or in the hand-run Evals workflow when the repo has the secrets.
