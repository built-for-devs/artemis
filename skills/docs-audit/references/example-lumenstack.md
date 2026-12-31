# Example: Docs audit for Lumenstack

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Lumenstack is an invented observability SDK for Python and Go services.

## Title block

# Docs audit: Lumenstack

Audience: sre-engineers · 2026-11-24 · docs path /docs · source commit 9f3c1ab · Quiver: artifact dau-0019

## 1. Scorecard

| Measure | Result | Score (0 to 5) | Evidence |
|---|---|---|---|
| Coverage | mean 2.6 across seven stages | 2 | Section 2 |
| Accuracy | 22 of 26 verified (85%) | 3 | Section 3 |
| Time to first working result | not reached; stopped at step 3 after 3:55 | 0 | Section 4 |
| Freshness | 26 of 31 pages current (84%) | 3 | Section 5 |
| Findability | 9 of 11 key pages within two clicks; 3 of 5 phrases matched | 3 | Section 5 |
| Docs score | | 11 of 25 | |

The lowest measure is time to first working result: the quickstart fails at step 3.

## 2. Coverage by stage

| Stage | Jobs | Served | Partly | Unserved | Score | Largest gap |
|---|---|---|---|---|---|---|
| Discovery | "what does it cost me in overhead"; compare it with the current tool (assumed) | 1 | 0 | 1 | 2 | compare it with the current tool (assumed) |
| First Impression | "does it work with Go"; "can I try it without a call" | 2 | 0 | 0 | 4 | none |
| Onboarding Setup | "install the SDK"; "get traces from a Go service"; "keep the key out of the repo" | 1 | 2 | 0 | 3 | "get traces from a Go service" |
| First Value | "see my first trace in the dashboard"; "find the slow span" | 1 | 1 | 0 | 3 | "see my first trace in the dashboard" |
| Adoption | "alert on p99 latency"; "change the sample rate"; "add a custom attribute"; "trace a queue worker" | 2 | 1 | 1 | 3 | "alert on p99 latency" |
| Expansion | "limit what the team can see"; "add a second service" | 0 | 1 | 1 | 2 | "limit what the team can see" |
| Advocacy | "share a trace link with a colleague" | 0 | 0 | 1 | 1 | "share a trace link with a colleague" |

## 3. Accuracy sample

Sampled 26 claims (quickstart in full: 12; others by rule: 14), verified 22 (85%). Rows: 26; verified 22, wrong 3, unverified 1.

Rule: method.md sampling rules 1-3.

| Claim | Page and line | Source and line | Result | Fix |
|---|---|---|---|---|
| Requires Python 3.9 or higher | /docs/quickstart.md:8 | `pyproject.toml:9` | verified | none |
| `pip install lumenstack==3.2.0` | /docs/quickstart.md:14 | `pyproject.toml:3` | verified | none |
| `lumen login --key-env <VAR>` | /docs/quickstart.md:21 | `src/cli/login.ts:18` | verified | none |
| Login prints "Logged in" | /docs/quickstart.md:24 | `src/cli/login.ts:52` | verified | none |
| `lumen init --region eu` | /docs/quickstart.md:33 | `src/cli/init.ts:41` | wrong | `lumen init --zone eu` |
| Init prints "Project created" | /docs/quickstart.md:36 | `src/cli/init.ts:97` | verified | none |
| `lumenstack.init(service="checkout")` | /docs/quickstart.md:45 | `sdk/__init__.py:22` | verified | none |
| `service` is required | /docs/quickstart.md:47 | `sdk/__init__.py:24` | verified | none |
| `@lumenstack.trace` decorator | /docs/quickstart.md:55 | `sdk/decorators.py:10` | verified | none |
| `lumen tail --service checkout` | /docs/quickstart.md:66 | `src/cli/tail.ts:30` | verified | none |
| `--service` flag on `tail` | /docs/quickstart.md:68 | `src/cli/tail.ts:12` | verified | none |
| Spans reach the dashboard at `/traces` | /docs/quickstart.md:74 | `web/routes.ts:41` | verified | none |
| Requires Go 1.21 | /docs/install.md:9 | `go/go.mod:3` | verified | none |
| Requires Python 3.8 | /docs/install.md:12 | `pyproject.toml:9` | wrong | "Requires Python 3.9 or higher." |
| `go get lumenstack.dev/go@v3.2.0` | /docs/install.md:25 | `go/go.mod:1` | verified | none |
| `LUMEN_ENDPOINT` overrides the collector URL | /docs/install.md:31 | `sdk/config.py:40` | verified | none |
| Collector port 4317 | /docs/install.md:34 | `sdk/config.py:42` | verified | none |
| Default sample rate is 100% | /docs/tracing.md:58 | `sdk/config.py:77` | wrong | "The default sample rate is 10%." |
| `sample_rate` takes 0.0 to 1.0 | /docs/tracing.md:61 | `sdk/config.py:80` | verified | none |
| `span.set_attribute(key, value)` | /docs/tracing.md:70 | `sdk/span.py:48` | verified | none |
| Attribute keys up to 128 characters | /docs/tracing.md:72 | `sdk/span.py:15` | verified | none |
| `flush()` blocks up to 5 seconds | /docs/tracing.md:84 | `sdk/exporter.py:61` | verified | none |
| `Span.end()` | /docs/api/span.md:90 | `sdk/span.py:66` | verified | none |
| `Span.set_status()` | /docs/api/span.md:104 | none found | unverified | Confirm with the SDK owner |
| `Span.duration_ms` | /docs/api/span.md:118 | `sdk/span.py:30` | verified | none |
| `Span.trace_id` is 32 hex characters | /docs/api/span.md:126 | `sdk/ids.py:8` | verified | none |

## 4. Time to first working result

Run in a scratch directory with the sandbox key in `LUMEN_SANDBOX_KEY`, product 3.2.0, with the person's permission.

| Step | Command | Expected output | Seen | Clock |
|---|---|---|---|---|
| 1 | `pip install lumenstack==3.2.0` | Successfully installed | Successfully installed | 0:41 |
| 2 | `lumen login --key-env LUMEN_SANDBOX_KEY` | Logged in | Logged in | 1:02 |
| 3 | `lumen init --region eu` | Project created | `Error: unknown option '--region'` | 3:55 |

Stopped at step 3 by the rule; steps 4 to 7 not run.

## 5. Freshness and findability

| Stale page | Source file | Source commit | Symbol the page names |
|---|---|---|---|
| /docs/tracing.md | `sdk/config.py` | 71de0c2 | `sample_rate` |
| /docs/alerts.md | `server/alerts.go` | b40a9d1 | `AlertRule.Window` |

| Audience phrase | Page with it in title or heading | Clicks from docs home |
|---|---|---|
| "trace a Go service" | /docs/go.md | 2 |
| "alert on latency" | none | not found |

## 6. Code and links

| Check | Count | First five locations |
|---|---|---|
| Broken internal links | 4 | /docs/alerts.md:20, /docs/go.md:88, /docs/api/index.md:5, /docs/api/span.md:12 |
| Fences without language tag | 9 | /docs/install.md:20, /docs/tracing.md:41 |
| Secret-looking strings | 0 | none |

## 7. Top gaps

| Priority | Gap | Stage | Fix | Owner | Effort |
|---|---|---|---|---|---|
| P1 | Quickstart fails at step 3 | Onboarding Setup | Replace `--region` with `--zone` at quickstart.md:33 and run the page in CI | docs | S |
| P1 | No page for traces from a Go service | Onboarding Setup | Write "Trace a Go service" from `examples/go` | SDK team | M |
| P2 | Default sample rate stated as 100% | Adoption | Correct tracing.md:58 to 10% | docs | S |
| P2 | No page for latency alerts | Adoption | Write "Alert on p99 latency" | docs | M |

## 8. Change since the last audit

No earlier audit exists in Quiver for this audience.

## Open decisions

1. Create tasks for the 4 gaps ranked P1 and P2? Recommend: yes.
2. Add a CI job that runs the quickstart commands on every docs change? Recommend: yes, owner SDK team.
