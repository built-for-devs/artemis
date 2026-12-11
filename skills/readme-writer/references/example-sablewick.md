# Example: README for Sablewick

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Sablewick is an invented Rust command-line tool that diffs database snapshots.

## Title block

# README: sablewick-cli

Audience: backend-engineers · 2026-11-24 · Kind: README · Owner: maintainers · Quiver: artifact rdm-0044

## 1. First success

| Option | Commands | Needs | Result the reader sees | Chosen | Reason |
|---|---|---|---|---|---|
| Local SQLite files | 4 | Rust 1.74 | A schema and row diff in the terminal | yes | No account, passes the clean-machine test |
| Hosted Postgres | 4 | A connection string | Same diff against a live database | no | The reader may not have a database to point at |
| Docker image | 3 | Docker | Same diff | no | Adds a tool; install via cargo is already one command |

Test: clean machine yes; copy-paste yes; result tied to the job yes; output shown yes; five commands or fewer yes.

## 2. Verified commands

| Command or prerequisite | Confirmed by | Source file and line | Result |
|---|---|---|---|
| Rust 1.74 | `rust-version = "1.74"` | Cargo.toml:5 | confirmed |
| `cargo install sablewick-cli` | `name = "sablewick-cli"` | Cargo.toml:2 | confirmed |
| `sablewick snapshot --db <path> --out <file>` | `Command::new("snapshot")`, `--db`, `--out` | src/cli.rs:41 | confirmed |
| `sablewick diff <a> <b>` | `Command::new("diff")` | src/cli.rs:63 | confirmed |
| `--format json` | `Arg::new("format")`, `json` | src/cli.rs:78 | confirmed |
| `cargo test` | `run: cargo test` | .github/workflows/ci.yml:16 | confirmed |
| `sablewick watch` | old README only | none | left out |
| `sqlite3 app.sqlite "UPDATE ..."` | considered for First success | none | left out |

## 3. The file

````markdown
# sablewick-cli

[![CI](https://github.com/sablewick-example/sablewick-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/sablewick-example/sablewick-cli/actions)

Sablewick compares two snapshots of a database and prints what changed in the schema and the rows. It is for backend engineers who write and run migrations. It answers the question asked after a bad deploy: what did that migration actually change?

## First success

You need Rust 1.74 or higher and two SQLite files, or any two copies of one.

```bash
cargo install sablewick-cli
sablewick snapshot --db app.sqlite --out before.snap
```

Run the migration you want to check against `app.sqlite`. Then:

```bash
sablewick snapshot --db app.sqlite --out after.snap
sablewick diff before.snap after.snap
```

Expected output, for a migration that changes one user's plan:

```text
table users: 1 row changed
  id=1  plan: free -> pro
```

## Usage

Machine-readable output:

```bash
sablewick diff before.snap after.snap --format json
```

## Troubleshooting

- `unable to open database file`: the `--db` path is wrong or not readable. Pass the full path to the file.
- `could not find system library 'sqlite3'`: reported fix: install your system's SQLite development package, then run the install again.

## Docs and help

- Docs: https://sablewick.example/docs
- Issues: https://github.com/sablewick-example/sablewick-cli/issues
- Changelog: CHANGELOG.md

## Contributing

See CONTRIBUTING.md. Run the tests with `cargo test`.

## License

MIT, see LICENSE.
````

## 4. Changes from the existing README

| Section | Change | Reason |
|---|---|---|
| Logo and table of contents | removed | Sat above the description |
| Install | moved | Now inside First success |
| Watch mode | removed | `sablewick watch` is not in `src/cli.rs` |
| CI badge | kept | Read by the repo's status checks |

## 5. Claims and sources

| Claim in the file | Source |
|---|---|
| Compares two snapshots and prints schema and row changes | `src/cli.rs:63` and the `diff` module's output strings |
| Expected output text | `tests/diff_output.rs:22` |
| Both Troubleshooting errors and their fixes | research entries 14 and 19 |

## Open decisions

1. The old README describes `sablewick watch`. Remove the claim, or restore the command in `src/cli.rs`? Recommend: remove the claim.
2. `sqlite3` is not named in any repo file, so First success asks the reader to run their own migration. Add a sample script to `examples/` that changes a row? Recommend: yes.
3. The SQLite development package fix comes from research entry 19, not the repo. Confirm it? Recommend: yes, test it on a clean machine.
4. Add a Postgres first success beside the SQLite one? Recommend: no; keep one path.
