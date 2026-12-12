# Example: AEO audit for Corbelhook

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Corbelhook is an invented company: a webhook delivery API (signing, retries, delivery logs) for SaaS teams that send events to their customers. Audience slug `platform-builders`. Competitors in its Quiver list: Relaywell and Hookspan. Site repo: `corbelhook/site`. Site owner: Marcus Lindqvist. Marketing owner: Dana Okafor.

## Title block

# AEO audit: corbelhook.dev 2026-11-27

Using: site corbelhook.dev (from the search console property), audience platform-builders.

Key pages: 7, from the main navigation (home, pricing, docs home, delivery, retries, logs, security) · Compared with: 2026-10-30 · Owner: Dana Okafor · Quiver: quivergtm.dev/a/art_c07b42

## 1. Result and change

Passes 12 of 18. Last audit: passes 10 of 18.

| Change | Checks |
|---|---|
| Newly passing | 4 Sitemap (lastmod added to every URL), 15 Main content without JavaScript (docs now server-rendered) |
| Newly failing | none |
| Still failing | 1, 2, 3, 6, 11, 13 |
| Newly applicable | none |

## 2. Fails

| # | Check | Evidence (URL, status, line) | Fix |
|---|---|---|---|
| 1 | AI crawlers allowed in robots.txt | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: CCBot` / `Disallow: /` (line 9)<br>https://corbelhook.dev/robots.txt \| 200 \| `User-agent: Bytespider` / `Disallow: /` (line 12) | F1 |
| 2 | llms.txt | https://corbelhook.dev/llms.txt \| 404 \| file missing | F2 |
| 3 | llms-full.txt or markdown pages | https://corbelhook.dev/llms-full.txt \| 404 \| file missing<br>https://corbelhook.dev/index.md \| 404 \| no markdown version<br>https://corbelhook.dev/pricing.md \| 404 \| no markdown version<br>https://corbelhook.dev/docs.md \| 404 \| no markdown version<br>https://corbelhook.dev/delivery.md \| 404 \| no markdown version<br>https://corbelhook.dev/retries.md \| 404 \| no markdown version<br>https://corbelhook.dev/logs.md \| 404 \| no markdown version<br>https://corbelhook.dev/security.md \| 404 \| no markdown version | F3 |
| 6 | Organization schema | https://corbelhook.dev/ \| 200 \| `Organization` has `name`, `url`; `logo` and `sameAs` missing | F4 |
| 11 | Answer-first structure | https://corbelhook.dev/ \| 200 \| "Ship webhooks your customers can trust. Built on infrastructure that never sleeps, so your team can focus on the product." Says neither what it is nor who it is for<br>https://corbelhook.dev/pricing \| 200 \| "Plans for SaaS teams that send webhooks": both<br>https://corbelhook.dev/docs \| 200 \| "Send signed webhooks to your customers": both<br>https://corbelhook.dev/delivery \| 200 \| "One API call delivers an event to every customer endpoint": both<br>https://corbelhook.dev/retries \| 200 \| "Retries for teams whose customers' endpoints go down": both<br>https://corbelhook.dev/logs \| 200 \| "A delivery log your support team can search": both<br>https://corbelhook.dev/security \| 200 \| "Signed payloads for SaaS webhooks": both | F5 |
| 13 | Comparison pages | https://corbelhook.dev/compare/relaywell \| 200 \| title "Corbelhook vs Relaywell"<br>https://corbelhook.dev/sitemap.xml \| 200 \| no page names Hookspan | F6 |

| Crawler | Allowed | Evidence |
|---|---|---|
| GPTBot | yes | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: *` / `Allow: /` |
| ClaudeBot | yes | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: *` / `Allow: /` |
| Claude-Web | yes | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: *` / `Allow: /` |
| PerplexityBot | yes | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: *` / `Allow: /` |
| Google-Extended | yes | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: *` / `Allow: /` |
| Applebot-Extended | yes | https://corbelhook.dev/robots.txt \| 200 \| `User-agent: *` / `Allow: /` |
| CCBot | no | https://corbelhook.dev/robots.txt \| 200 \| line 9, `Disallow: /` |
| Bytespider | no | https://corbelhook.dev/robots.txt \| 200 \| line 12, `Disallow: /` |

No memory or `learnings` entry marks either block deliberate.

## 3. Fixes

### F1: 1 robots.txt
`corbelhook/site`, `public/robots.txt`

```diff
 User-agent: CCBot
-Disallow: /
+Allow: /

 User-agent: Bytespider
-Disallow: /
+Allow: /
```

### F2: 2 llms.txt
`corbelhook/site`, `public/llms.txt` (new file)

```markdown
# Corbelhook

> Webhook delivery API for SaaS teams that send events to their customers: signed payloads, automatic retries and a delivery log per endpoint.

## Product
- [Delivery](https://corbelhook.dev/delivery): send signed webhooks from one API call
- [Retries](https://corbelhook.dev/retries): retry schedule, backoff and dead-letter handling
- [Logs](https://corbelhook.dev/logs): every attempt with request, response and timing
- [Security](https://corbelhook.dev/security): signing, key rotation and IP allowlists
- [Pricing](https://corbelhook.dev/pricing): plans and per-event prices

## Docs
- [Docs home](https://corbelhook.dev/docs): quickstarts for Node, Python and Go
```

### F3: 3 markdown versions
`corbelhook/site`, `astro.config.mjs`: turn on the existing `@corbelhook/md-export` integration the docs already use, so every page under `/` also builds at `<path>.md`.

### F4: 6 Organization schema
`corbelhook/site`, `src/layouts/Base.astro`, replacing the current block:

```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Corbelhook",
  "url": "https://corbelhook.dev",
  "logo": "https://corbelhook.dev/brand/corbelhook-512.png",
  "sameAs": ["https://github.com/corbelhook", "https://www.linkedin.com/company/corbelhook"]
}
```

### F5: 11 Home page first paragraph
`corbelhook/site`, `src/pages/index.astro`, hero paragraph:

"Corbelhook is a webhook delivery API for SaaS teams that send events to their customers. One call signs the payload, retries failed deliveries and logs every attempt." Claims from `proofPoints` entries 1 and 3. No word from `wordsToAvoid` ("seamless", "never").

### F6: 13 Comparison page for Hookspan
Brief for `artemis:competitors`: Corbelhook vs Hookspan for teams sending customer-facing webhooks. Compare signing, retry control, log retention and pricing per event, from `list_competitors` entry for Hookspan and `whyAlternativesFallShort`. Problem-aware prompt pa-06 from the `webhook-delivery` set names Hookspan on 4 engines.

## 4. Passes

| # | Check | Evidence (URL, status, line) |
|---|---|---|
| 4 | Sitemap | https://corbelhook.dev/sitemap.xml \| 200 \| 142 URLs, all 200, all with lastmod |
| 5 | Canonical tags | https://corbelhook.dev/ \| 200 \| one self-canonical<br>https://corbelhook.dev/pricing \| 200 \| one self-canonical<br>https://corbelhook.dev/docs \| 200 \| one self-canonical<br>https://corbelhook.dev/delivery \| 200 \| one self-canonical<br>https://corbelhook.dev/retries \| 200 \| one self-canonical<br>https://corbelhook.dev/logs \| 200 \| one self-canonical<br>https://corbelhook.dev/security \| 200 \| one self-canonical<br>https://corbelhook.dev/sitemap.xml \| 200 \| the other 135 indexable URLs also have one absolute self-canonical each |
| 7 | SoftwareApplication schema | https://corbelhook.dev/delivery \| 200 \| `offers.price` "49", `priceCurrency` "USD"<br>https://corbelhook.dev/retries \| 200 \| `offers.price` "49", `priceCurrency` "USD"<br>https://corbelhook.dev/logs \| 200 \| `offers.price` "49", `priceCurrency` "USD" |
| 9 | Article schema | https://corbelhook.dev/blog \| 200 \| 20 of 20 recent posts have `author` and `datePublished` |
| 10 | BreadcrumbList | https://corbelhook.dev/sitemap.xml \| 200 \| 96 nested pages, all with `BreadcrumbList` |
| 12 | FAQ coverage | https://corbelhook.dev/retries \| 200 \| answers "what happens to webhooks when an endpoint is down": "Retries run for 72 hours"<br>https://corbelhook.dev/logs \| 200 \| answers "how do I see why a webhook failed": "Every attempt is logged" |
| 14 | Pricing without JavaScript | https://corbelhook.dev/pricing \| 200 \| `<table>`: "Team, $49 per month" |
| 15 | Main content without JavaScript | https://corbelhook.dev/ \| 200 \| H1 present, 97% of rendered words in the plain fetch<br>https://corbelhook.dev/pricing \| 200 \| H1 present, 99% of rendered words in the plain fetch<br>https://corbelhook.dev/docs \| 200 \| H1 present, 98% of rendered words in the plain fetch<br>https://corbelhook.dev/delivery \| 200 \| H1 present, 96% of rendered words in the plain fetch<br>https://corbelhook.dev/retries \| 200 \| H1 present, 95% of rendered words in the plain fetch<br>https://corbelhook.dev/logs \| 200 \| H1 present, 91% of rendered words in the plain fetch<br>https://corbelhook.dev/security \| 200 \| H1 present, 97% of rendered words in the plain fetch |
| 16 | Core Web Vitals | https://corbelhook.dev/ \| 200 \| lab, TBT for INP: LCP 1.9 s, CLS 0.02, TBT 110 ms<br>https://corbelhook.dev/delivery \| 200 \| LCP 1.7 s, CLS 0.01, TBT 90 ms<br>https://corbelhook.dev/retries \| 200 \| LCP 1.8 s, CLS 0.01, TBT 95 ms<br>https://corbelhook.dev/logs \| 200 \| LCP 2.1 s, CLS 0.03, TBT 140 ms |
| 17 | Headings outline | https://corbelhook.dev/ \| 200 \| one H1; H2 "What happens when an endpoint is down?"<br>https://corbelhook.dev/pricing \| 200 \| one H1; H2 "What counts as an event?"<br>https://corbelhook.dev/docs \| 200 \| one H1; H2 "How do I send a first webhook?"<br>https://corbelhook.dev/delivery \| 200 \| one H1; H2 "One call signs the payload"<br>https://corbelhook.dev/retries \| 200 \| one H1; H2 "How long do retries run?"<br>https://corbelhook.dev/logs \| 200 \| one H1; H2 "Every attempt is searchable"<br>https://corbelhook.dev/security \| 200 \| one H1; H2 "How do I rotate a key?" |
| 19 | Internal links | https://corbelhook.dev/ \| 200 \| /pricing, /docs, /delivery, /retries, /logs and /security all linked, depth 1 |
| 20 | Agent-facing surfaces | https://corbelhook.dev/openapi.json \| 200 \| linked from https://corbelhook.dev/docs |

## 5. Not applicable and not run

| # | Check | Result | Reason |
|---|---|---|---|
| 8 | FAQPage schema | not applicable | none \| not fetched \| no key page has FAQ content |
| 18 | Author pages | not applicable | https://corbelhook.dev/blog \| 200 \| posts are bylined "Corbelhook team", no named authors |

## Open decisions

- D1 | yes_no | content-publish | Open a PR in corbelhook/site allowing CCBot and Bytespider in robots.txt? | recommend: yes | reason: 2 of 8 AI crawlers blocked, no record it was deliberate | score: 28/30 | evidence: https://corbelhook.dev/robots.txt | artifact: quivergtm.dev/a/art_c07b42
- D2 | yes_no | content-publish | Open a PR in corbelhook/site adding llms.txt as drafted in F2? | recommend: yes | reason: 404 at the root | score: 28/30 | evidence: https://corbelhook.dev/llms.txt | artifact: quivergtm.dev/a/art_c07b42
- D3 | yes_no | content-publish | Open a PR in corbelhook/site turning on markdown export for all pages? | recommend: yes | reason: no key page has a markdown version | score: 28/30 | evidence: https://corbelhook.dev/llms-full.txt | artifact: quivergtm.dev/a/art_c07b42
- D4 | yes_no | content-publish | Open a PR in corbelhook/site adding logo and sameAs to the Organization schema? | recommend: yes | reason: two required properties missing | score: 28/30 | evidence: https://corbelhook.dev/ | artifact: quivergtm.dev/a/art_c07b42
- D5 | yes_no | content-publish | Open a PR in corbelhook/site replacing the home page hero paragraph with F5? | recommend: yes | reason: first 50 words say neither what nor who | score: 28/30 | evidence: https://corbelhook.dev/ | artifact: quivergtm.dev/a/art_c07b42
- D6 | yes_no | competitors | Draft a Corbelhook vs Hookspan comparison page from the F6 brief? | recommend: yes | reason: only competitor without a comparison page | score: 28/30 | evidence: https://corbelhook.dev/sitemap.xml | artifact: quivergtm.dev/a/art_c07b42
