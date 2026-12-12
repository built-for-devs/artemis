# Example: Docs review for Tidewire

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Tidewire is an invented CLI that relays webhooks to a developer's local machine.

## Title block

# Docs review: Forward webhooks to localhost

Audience: backend-engineers · 2026-11-24 · docs/guides/relay-events.md · Quiver: artifact rev-0031

## 1. Verdict

Not ready. One Must fix: the listen command fails as written (rule: any Must fix means Not ready). The most expensive finding is `docs/guides/relay-events.md:41`, where `--forward 3000` is rejected by the CLI.

| Category | Must fix | Should fix | Nit |
|---|---|---|---|
| Structure | 0 | 2 | 0 |
| Style | 0 | 1 | 3 |
| Consistency | 0 | 2 | 0 |
| Code | 1 | 3 | 0 |
| Total | 1 | 8 | 3 |

## 2. Doc profile

| Item | Value |
|---|---|
| Path | docs/guides/relay-events.md |
| Doc type | how-to |
| The reader's task | Receive a provider's webhook on localhost:3000 |
| Repo style guide | docs/STYLE.md (second person, no "simply") |
| Words | 780 |
| Code blocks | 6 |
| Source checked | tidewire/cli at tag 2.4.0 |

## 3. Findings

One row per line. Found is that line's text, copied. Replace with takes its place, ready to paste; `<br>` marks a line break inside a cell.

### Structure

| Location | Severity | Found | Replace with | Why |
|---|---|---|---|---|
| docs/guides/relay-events.md:9 | Should fix | "## Steps" | "## Prerequisites<br><br>You need Node 20 or later and a Tidewire account.<br><br>## Steps" | No prerequisites before step 1; `package.json` engines is `>=20` |
| docs/guides/relay-events.md:33 | Should fix | "3. Log in, then copy your API key from the dashboard." | "3. Log in.<br>4. Copy your API key from the dashboard." | One action per step |

### Style

| Location | Severity | Found | Replace with | Why |
|---|---|---|---|---|
| docs/guides/relay-events.md:14 | Should fix | "Simply run" | "Run" | docs/STYLE.md rule 4; dismissive word |
| docs/guides/relay-events.md:22 | Nit | "Open the dashboard [here](https://app.tidewire.example)." | "Open [the Tidewire dashboard](https://app.tidewire.example)." | Link text names the destination |
| docs/guides/relay-events.md:47 | Nit | "Read about signatures [here](https://docs.tidewire.example/signing)." | "Read [the signing guide](https://docs.tidewire.example/signing)." | Link text names the destination |
| docs/guides/relay-events.md:63 | Nit | "Rotate the key as described [here](https://docs.tidewire.example/signing#rotate)." | "Rotate the key as described in [the signing guide](https://docs.tidewire.example/signing#rotate)." | Link text names the destination |

### Consistency

| Location | Severity | Found | Replace with | Why |
|---|---|---|---|---|
| docs/guides/relay-events.md:18 | Should fix | "Paste your token into the prompt." | "Paste your API key into the prompt." | The flag is `--api-key` (`src/cli/auth.ts:12`) |
| docs/guides/relay-events.md:39 | Should fix | "Keep the secret out of version control." | "Keep the API key out of version control." | The flag is `--api-key` (`src/cli/auth.ts:12`) |

### Code

| Location | Severity | Found | Replace with | Why |
|---|---|---|---|---|
| docs/guides/relay-events.md:41 | Must fix | "tidewire listen --forward 3000" | "tidewire listen --port 3000 --forward http://localhost:3000/events" | `--forward` takes a URL; `src/cli/listen.ts:58` rejects a bare port |
| docs/guides/relay-events.md:42 | Should fix | "```" | "```<br>```text<br>Listening on https://hooks.tidewire.example/r/ab12cd34, forwarding to http://localhost:3000/events<br>```" | No output shown; output string in `src/cli/listen.ts:91` |
| docs/guides/relay-events.md:67 | Should fix | "```" | "```bash" | docs/STYLE.md: every block has a language tag |
| docs/guides/relay-events.md:70 | Should fix | "```" | "```<br>```text<br><paste the output of 'tidewire send --event invoice.paid' here><br>```" | No output shown; the source prints no fixed string, so the placeholder marks where it goes |

## 4. Term table

| Term variants | Where | Source of truth | Recommended |
|---|---|---|---|
| "token", "secret", "API key" | lines 18, 39, 55 | `--api-key` in `src/cli/auth.ts:12` | API key |

## 5. Code blocks checked

| Block | Lines | Language tag | Confirmed against | Result | Not run |
|---|---|---|---|---|---|
| install | 28 to 30 | bash | `package.json` name `tidewire` | confirmed | not run: installs software |
| login | 35 to 37 | bash | `src/cli/auth.ts:12` | confirmed | not run: needs a live account |
| listen | 40 to 42 | bash | `src/cli/listen.ts:58` | wrong | not run: opens a public relay |
| handler | 52 to 64 | javascript | `examples/express/server.js` | confirmed | not run: needs the relay |
| curl test | 67 to 70 | none | `src/cli/send.ts:20` | unconfirmed: flag `--event` not found | not run: sends a request |
| output | 74 to 76 | text | none | unconfirmed | not applicable |

## Open decisions

1. Rename the credential to "API key" in the other four guides that use "token"? Recommend: yes, one pass, owner docs.
2. Add `--event` to the CLI's `send` command or remove the curl test block? Recommend: remove the block; the flag does not exist at 2.4.0.
