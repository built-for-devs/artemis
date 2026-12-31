# Example: Content draft for Brackenly

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Brackenly is an invented company: a managed feature-flag service for Go backends, with a local evaluation library. Every figure below is invented for this example.

## Title block

# Content draft: Why your flag service shouldn't be on the request path

Audience: backend-leads · blog_post · slot 4 Dec 2026 (pillar: Reliability) · 27 Nov 2026 · Owner: Mara Ostrow · Quiver: content/brk-0412

## 1. Brief

| Field | Value |
|---|---|
| Reader | backend-leads: "will a flag outage take my API down?" |
| Thesis | A flag lookup that waits on the network turns the flag service's outage into yours. |
| Pillar | Reliability |
| Byline and voice | none; company voice |
| Journey stage | First Impression |
| Next step | Read the local-evaluation quickstart: /docs/local-eval |
| Target length | 200 to 1,600 words, set by the evidence |

Overlap check: "Flag evaluation latency" (published 2 Oct) covers speed, not failure. This post covers what happens when the service is unreachable, so it does not repeat it and links to it once.

## 2. Draft

| Field | Value |
|---|---|
| title | Why your flag service shouldn't be on the request path |
| slug | flag-service-request-path |
| description | A flag lookup that waits on the network turns the flag service's outage into yours. See what one staging drill measured with and without local evaluation. |
| tags | reliability, feature-flags, go |
| audience | backend-leads |

### The failure nobody drills

When did you last test what happens if the flag service goes down? If `client.Bool(ctx, "new-checkout")` makes an HTTP call, every request that reads a flag now depends on that call.

### What a timeout hides

How long does your lookup wait before it gives up? In our drill the timeout was 200 ms, and each request waited all of it before falling back. A flag lookup that waits on the network turns the flag service's outage into yours.

### Evaluate locally

Brackenly's Go library downloads the ruleset and evaluates flags in process. A lookup reads memory. The network is used only to refresh the ruleset.

```go
client, err := brackenly.NewClient(brackenly.Config{
    SDKKey:        os.Getenv("BRACKENLY_SDK_KEY"),
    RefreshEvery:  30 * time.Second,
    FallbackFile:  "flags.snapshot.json",
})
if err != nil {
    log.Fatal(err)
}
enabled := client.Bool(ctx, "new-checkout", brackenly.User{ID: "u_123"}, false)
```

If the refresh fails, the client keeps serving the last ruleset it has, and loads `flags.snapshot.json` when it starts with no network.

### The drill

In a drill we ran against a staging service, we blocked the flag endpoint for ten minutes. With remote lookups p99 went from 41 ms to 1.9 s. With local evaluation p99 stayed within 3 ms of baseline.

### Next step

Read the [local-evaluation quickstart](/docs/local-eval) and run the drill against your own staging service.

## 3. Evidence

| Claim | Source | Used in section |
|---|---|---|
| "If `client.Bool(ctx, "new-checkout")` makes an HTTP call, every request that reads a flag now depends on that call" | docs page /docs/remote-eval | The failure nobody drills |
| "In our drill the timeout was 200 ms, and each request waited all of it before falling back." | research entry R-88 (staging drill) | What a timeout hides |
| "A flag lookup that waits on the network turns the flag service's outage into yours." (thesis) | follows from /docs/remote-eval and R-88 | What a timeout hides |
| "Brackenly's Go library downloads the ruleset and evaluates flags in process." | docs page /docs/local-eval, proofPoints entry PP-7 | Evaluate locally |
| "A lookup reads memory. The network is used only to refresh the ruleset." | docs page /docs/local-eval | Evaluate locally |
| "the client keeps serving the last ruleset it has, and loads `flags.snapshot.json` when it starts with no network" | docs page /docs/local-eval | Evaluate locally |
| "we blocked the flag endpoint for ten minutes. With remote lookups p99 went from 41 ms to 1.9 s. With local evaluation p99 stayed within 3 ms of baseline." | research entry R-88 (staging drill, run by Dev Okafor) | The drill |
| "Flag evaluation latency" covers speed | content/brk-0377 | Brief |

Sentence walk:

1. "When did you last test what happens if the flag service goes down?": question
2. "If `client.Bool(ctx, "new-checkout")` makes an HTTP call, every request that reads a flag now depends on that call.": row 1
3. "How long does your lookup wait before it gives up?": question
4. "In our drill the timeout was 200 ms, and each request waited all of it before falling back.": row 2
5. "A flag lookup that waits on the network turns the flag service's outage into yours.": row 3
6. "Brackenly's Go library downloads the ruleset and evaluates flags in process.": row 4
7. "A lookup reads memory.": row 5
8. "The network is used only to refresh the ruleset.": row 5
9. The code block: instruction, no fact
10. "If the refresh fails, the client keeps serving the last ruleset it has, and loads `flags.snapshot.json` when it starts with no network.": row 6
11. "In a drill we ran against a staging service, we blocked the flag endpoint for ten minutes.": row 7
12. "With remote lookups p99 went from 41 ms to 1.9 s.": row 7
13. "With local evaluation p99 stayed within 3 ms of baseline.": row 7
14. "Read the local-evaluation quickstart and run the drill against your own staging service.": instruction, no fact

## 4. Gaps

- No production incident quoted. Task created: "Source: a customer incident for 'Why your flag service shouldn't be on the request path'" (assigned Mara Ostrow).

## Open decisions

1. The staging drill is the only measured result. It is labelled as staging and the claim is worded to match. This rides on the publish decision; it is not a separate one.
2. Skipped: a comparison against two named alternatives. Reason: no sourced benchmark exists in research; a comparison would be unsourced.
