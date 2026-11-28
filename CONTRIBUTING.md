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
3. Write the template, rubric (`shipped: true`), example and evals.
4. Add the skill to a section in `scripts/skill-groups.json`.
5. Run the checks below.

Vendored skills from `coreyhaines31/marketingskills` keep their method text byte-for-byte. Change only their intake, output and related sections, and add files in `references/`. Upstream eval assertions that conflict with Quiver go in `evals/quiver-overrides.json`, never in `evals.json`.

## Adding an adapter

Copy [`adapters/_template/`](adapters/_template/README.md) to `adapters/<category>-<tool>/`. Implement exactly the operations the category's other adapters implement, cite the vendor's API docs under every call, and keep workspace field names in the Quiver integrations config, not in the adapter.

## Checks

```
npm install
npm test            # structural checks and catalog freshness
npm run catalog     # regenerate docs/SKILLS.md and docs/ADAPTERS.md after changing skills or adapters
npm run validate    # claude plugin validate . (needs Claude Code)
```

To run a skill's evals, use the [artemis-agent](https://github.com/built-for-devs/artemis-agent) repo: `artemis eval <skill>` with a model key, or `node scripts/claude-code-eval/run.ts <skill>` with your Claude Code login.

## Pull requests

Use conventional commit messages (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). Describe what the skill or adapter does, the checks you ran, and eval results for any skill you changed. CI runs `npm test` and the plugin validator on every pull request.
