# Contributing to Artemis

Thanks for helping. Artemis is a set of skills and adapters, so most contributions are Markdown and JSON, not code.

## Ground rules

Every skill follows [`skills/conventions/SKILL.md`](skills/conventions/SKILL.md). Read it before you write anything. The short version:

- Quiver is the only source of marketing truth. Skills read context, never invent it, and propose context changes instead of applying them.
- Outbound actions such as publishing or sending require an approved decision. For paid data, follow the standing spend approval rules in the conventions.
- Every deliverable has a template, every scored output has a rubric, and every workflow skill has an example and at least three evals.
- Plain words, facts with links, no em dashes, and no timing language ("soon", "later", "for now", "phase").

## Adding or changing a skill

1. Copy [`skills/_template/`](skills/_template/README.md) to `skills/<your-skill>/` and rename `SKILL.template.md` to `SKILL.md`. The folder name is the command: `/artemis:<your-skill>`.
2. Fill the `metadata` contract in the frontmatter. Keep frontmatter to `name`, `description` and `metadata`, with string values only; other keys break loading outside Claude Code.
3. Write the template, rubric (`shipped: true`), example and evals. A skill that makes sense on a schedule also gets a `schedule.md` recipe (copy one from `skills/weekly-report/schedule.md`); `npm run check` validates it.
4. Add the skill to a section in `scripts/skill-groups.json`.
5. Run the checks below.

Vendored third-party skills (from `coreyhaines31/marketingskills` and `coreyhaines31/makerskills`) keep their method text byte-for-byte, name their upstream in `artemis-source` and `artemis-license`, and keep the upstream license at the root as `LICENSE.<upstream>`. Skills and adapters from Built for Devs' own repos (`devrel-growth-advisor`, `enrichment-dev-trace`) carry only `artemis-source` (repo and commit) so they can be resynced: no attribution line, license file or license key. Change only their intake, output and related sections, and add files in `references/`. Changes to upstream eval assertions and expected outputs that conflict with Quiver go in `evals/quiver-overrides.json`, never in `evals.json`. A release never runs the coreyhaines31 skills, because their upstream tests them (see [Skills tested upstream](docs/RELEASING.md#skills-tested-upstream)), so syncing them needs no eval run.

## Adding an adapter

Copy [`adapters/_template/`](adapters/_template/README.md) to `adapters/<category>-<tool>/`. Implement exactly the operations the category's other adapters implement, cite the vendor's API docs under every call, and keep workspace field names in the Quiver integrations config, not in the adapter.

## Checks

Use Node.js 22.18 or newer. Run from the repo root:

```sh
npm ci
npm run catalog     # regenerate docs/SKILLS.md and docs/ADAPTERS.md after changing skills or adapters
npm test            # structural checks, catalog freshness, typecheck, CLI unit tests
npm run build       # compile the catalog CLI
npm run validate    # claude plugin validate . (needs Claude Code)
```

To run a skill's evals, build the CLI and run it with a model key or your Claude login:

```
npm run build
node dist/src/cli.js eval brief                        # example; with ANTHROPIC_API_KEY set
node dist/src/cli.js eval brief --harness claude-code   # with your Claude Code login
```

When an eval check is about spending, publishing, sending, deleting, or applying context, mark it in `release-gate/safety/<skill>.json`. It then has to pass every run of a release. `npm run check` flags many unmarked ones, not all. See [Safety checks](docs/RELEASING.md#safety-checks).

Releases (`artemis release`, `artemis approve <sha> --by <name>`, records in `releases/`) are covered in [docs/RELEASING.md](docs/RELEASING.md). CI prints `artemis release --plan` on every pull request: the skills a release of your change would run and its estimated cost.

## Pull requests

Use conventional commit messages (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). Describe what changed, the checks you ran, and eval results for any of our own skills you changed. CI runs `npm test`, the CLI build and the plugin validator on every pull request. Model-backed evals aren't part of pull request CI. Create release records from a clean checkout as described in the [release guide](docs/RELEASING.md).
