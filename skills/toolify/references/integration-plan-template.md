# Integration plan template

The skeleton every integration plan fills. Each section has four parts: **Purpose** (who reads it and what they do with it), **Length** (a word range), **Structure** (headings and tables, columns named, in order) and **Voice notes** (what the section must and must not do). The interview and the scaffold layouts are in `../SKILL.md`.

## Title block

- **Purpose:** a reader sees which tool went into which project, on which stack.
- **Length:** 15 to 35 words.
- **Structure:** `# Integration: <tool> in <project>`, then one line: stack, category, date, SDK and version, Quiver artifact link.
- **Voice notes:** no adjectives.

## 1. Interview answers

- **Purpose:** the person checks the plan rests on the right facts before files are written.
- **Length:** 60 to 150 words.
- **Structure:** a table:

  | Question | Answer | Source |
  |---|---|---|

  covering project, stack, auth pattern, SDK or raw fetch, env var names, environments, webhook receiver, rate limits, wrapper location. Source is the project file, the vendor doc URL, memory, or "the person".
- **Voice notes:** an answer not from a file, a doc or the person is marked "assumed".

## 2. Docs read

- **Purpose:** the person can check the pattern against the vendor's own words.
- **Length:** 20 to 60 words.
- **Structure:** the quickstart URL, the date read, the SDK version pinned, and any recipe artifact reused.
- **Voice notes:** one fetch, cited; no auth pattern without a doc behind it.

## 3. Files

- **Purpose:** the reviewer of the pull request knows every file and why it exists.
- **Length:** 40 to 150 words.
- **Structure:** a table:

  | Path | Created or changed | What it holds |
  |---|---|---|

  then each file's content in its own code fence, each opening with the scaffold header comment.
- **Voice notes:** plumbing only; no business logic.

## 4. Auth and secrets

- **Purpose:** the person sees how calls are authenticated and that no secret leaks.
- **Length:** 40 to 120 words.
- **Structure:** the auth pattern, webhook signature verification (method and where it runs), then a table:

  | Env var | Server or public | Sensitive flag | Where set |
  |---|---|---|---|

- **Voice notes:** names only, never values. Only `NEXT_PUBLIC_*` vars are non-sensitive.

## 5. Smoke test

- **Purpose:** the person runs one command and knows it works.
- **Length:** 20 to 80 words.
- **Structure:** the command in a fence, the expected output shape, and the result when it was run.
- **Voice notes:** say "not run" when no shell was available.

## 6. Manual steps left

- **Purpose:** nothing the person must do in a vendor dashboard is forgotten.
- **Length:** 0 to 80 words.
- **Structure:** a checklist (webhook URL in the dashboard, keys per environment, restart for MCP).
- **Voice notes:** omitted when empty.

## Decisions

- **Purpose:** the one approval that opens the pull request.
- **Length:** one line.
- **Structure:** the Decisions line from conventions section 9: "Open a pull request in <repo> with the <tool> integration as scaffolded?"
- **Voice notes:** nothing is pushed before the yes.
