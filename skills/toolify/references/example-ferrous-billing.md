# Example: Integration plan for Ferrous

> Match its specificity (doc cited with SDK version, env var names with sensitivity, a smoke test with its result, manual steps listed), not its tool, stack or files.

One finished integration plan, filled to `integration-plan-template.md`, for an invented company: Ferrous, a log-search API, wiring Resend into its Next.js marketing site for the docs newsletter signup.

## Title block

# Integration: Resend in ferrous-web

Next.js (App Router, TypeScript) · Email · 2026-11-30 · `resend@6.1.0` · Quiver: artifact "Integration: Resend in ferrous-web 2026-11-30"

## 1. Interview answers

| Question | Answer | Source |
|---|---|---|
| Project | `ferrous-web` | cwd |
| Stack | Next.js 16, App Router | `package.json` |
| Auth pattern | API key, `Authorization: Bearer` | resend.com/docs/api-reference/introduction |
| SDK | official `resend` SDK | vendor docs |
| Env vars | `RESEND_API_KEY`, `RESEND_AUDIENCE_ID` | vendor convention |
| Environments | preview and production keys differ | the person |
| Webhook receiver | yes, for bounces | the person |
| Rate limits | 2 requests per second per team | resend.com/docs/api-reference/rate-limit |
| Wrapper location | `src/lib/resend.ts` | default |

## 2. Docs read

resend.com/docs/send-with-nextjs, read 2026-11-30. SDK pinned at `6.1.0`. No saved recipe for Resend on Next.js; one saved from this run.

## 3. Files

| Path | Created or changed | What it holds |
|---|---|---|
| `src/lib/resend.ts` | created | client singleton, `addContact(email)` |
| `src/app/api/webhooks/resend/route.ts` | created | bounce webhook, Svix signature check |
| `src/app/api/resend/example/route.ts` | created | one POST that adds a contact |
| `.env.local.example` | changed | the two var names, placeholder values |

(file contents follow in fences, each opening with `// Scaffolded by /toolify on 2026-11-30. Official docs: https://resend.com/docs/send-with-nextjs. SDK version: 6.1.0.`)

## 4. Auth and secrets

Bearer API key from `RESEND_API_KEY`, server only. Webhook verified with the Svix headers per resend.com/docs/webhooks/verify, before the body is parsed.

| Env var | Server or public | Sensitive flag | Where set |
|---|---|---|---|
| `RESEND_API_KEY` | server | `--sensitive` | Vercel preview, production |
| `RESEND_AUDIENCE_ID` | server | `--sensitive` | Vercel preview, production |
| `RESEND_WEBHOOK_SECRET` | server | `--sensitive` | Vercel production |

## 5. Smoke test

```bash
curl -s -H "Authorization: Bearer $RESEND_API_KEY" https://api.resend.com/audiences | head -c 200
```

Expected: `{"object":"list","data":[...]}`. Run: returned one audience, "docs-newsletter".

## 6. Manual steps left

- [ ] Add `https://ferrous.dev/api/webhooks/resend` in the Resend dashboard, event `email.bounced`.
- [ ] Set the production key in Vercel (the preview key is set).

Resend is an email tool Artemis skills use through the `email` category; `adapters/email-resend` already covers it, so no new adapter is needed.

## Decisions
- D1 | yes_no | toolify | Open a pull request in ferrous-web with the Resend integration as scaffolded? | recommend: yes | reason: doc-cited, webhook verified, smoke test passed | score: 8.8/10 | evidence: https://resend.com/docs/send-with-nextjs | artifact: Integration: Resend in ferrous-web 2026-11-30
