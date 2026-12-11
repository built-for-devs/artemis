---
name: agent-readiness
description: "When the person wants to know whether AI assistants and their crawlers can read the site: robots rules for AI bots, llms.txt, sitemaps, schema, answer-first pages, pages that render without JavaScript, API and MCP surfaces. Runs the twenty-check AEO audit with evidence per check, fails first, drafts a fix for each fail and raises one decision per fix; re-runs compare with the last audit. Also use when they say 'AEO audit', 'is our site readable by ChatGPT', 'do we need llms.txt', 'are we blocking GPTBot', 'agent-ready site', or the casual 'can the ai bots even read our site'. For whether assistants actually name the brand, see ai-visibility. For a full technical SEO audit, see seo-audit."
metadata:
  artemis-inputs: "site, pages (optional), repo (optional)"
  artemis-reads: "positioning, audience, competitors, voice, proof, aiVisibility"
  artemis-pulls: "competitors, aeo-history"
  artemis-writes: "artifact, aeo-audit, metrics, decision"
  artemis-adapters: "browser, repo, magister (optional)"
  artemis-output-type: "aeo-audit"
  artemis-public: "true"
  artemis-decision: "per-item yes_no"
---

# Agent readiness

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `productCategory` and `coreProblem` (check 11 and the rewritten first paragraphs), the audience entry, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `proofPoints`, `competitiveLandscape`, and `aiVisibility` (check 12 uses the problem-aware prompts). When `aiVisibility` is absent, say so in one line: check 12 is marked "not run" and `artemis:ai-visibility` in `write-set` mode is what unlocks it.
2. **Lists.** `list_competitors` for check 13. `get_aeo_history(site)` for the last audit to compare against, once step 5 has settled the site.
3. **Memory.** `recall(query: "agent readiness audit", scope: "me")` and `recall(query: "agent readiness audit", scope: "workspace")` when the memory tools exist. Apply working preferences (which repo branch PRs target, crawlers the team blocks on purpose), never facts about the product.
4. **Rubric.** Look up the workspace rubric for `aeo-audit` (conventions, section 5). When there is none, offer the shipped one in `references/aeo-audit-rubric.md`.
5. **Site and key pages.** Settle the site before `get_aeo_history` and before the first page is opened, because both need it. Take it from the first of these that has it:
   1. the `site` input or a domain in the request;
   2. a site URL or domain in a context field you read, the `aiVisibility` brand terms included;
   3. the search console property: `get_integrations` with no category, then the search console entry's `fields.property` (`sc-domain:example.com` means `https://example.com`);
   4. the host of the live URL on a published piece: `list_content(status: "published")`, then `get_content` on the newest rows until one shows a distribution or canonical URL.

   Make the calls in 3 and 4 only when the sources above them came up empty, and make them then, even when a repo file or an old audit already shows a domain. Never build a domain from the company or product name, and never take one from this skill's examples, even when the guess would open. When all four are empty, raise one `answer` decision asking for the site's URL and stop. Key pages are the `pages` input; when it is missing, use the home page, the pricing page, the docs home, and every product or feature page linked from the home page's main navigation, and say so. The "top three landing pages" for check 16 are the first three of those after the home page unless the person names others.
6. **Questions.** Ask only what Quiver and the site don't answer: whether the product has a public API (check 20) when context doesn't say, and which repo holds the site when `repo` is missing. Confirm rather than re-ask: "Context says <product> has a public REST API. Check 20 applies?"

## Method

Load `references/method.md` for how each check is run, what passes, and the evidence each one records.

1. **Magister first.** When the `magister` adapter is connected, read its latest AEO audit (`/v1/audits/aeo`) and map its checks to the twenty below; run only the checks it does not cover.
2. **Fetch as the crawlers do.** Two reads per key page. The plain read is an HTTP GET with no JavaScript (what most AI crawlers see), made with any plain fetch the session has. The rendered read is the `browser` adapter's `open` and `read`. Say which reads ran:
   - Both: run everything.
   - No browser adapter: run the checks on the plain read. Checks 15 and 16 need the rendered page, so both are "not run", with the evidence `<home URL> | <plain status> | rendered page not read: no browser adapter connected (Browserbase or Playwright local unlocks it)`.
   - Browser adapter only: run the checks on the adapter's `html` and say so in the coverage line. Check 15 is "not run", with the evidence `<home URL> | <status> | plain page not read: no plain HTTP fetch in this session`.
   - Neither: stop. "This audit needs browser (Browserbase or Playwright local). Connect one and run again."
3. **Run the twenty checks.** Each one is pass, fail, not applicable, or not run, and every one carries evidence in this form, one line per page it used:

   `https://<host>/<path> | <status> | <line matched, or what is missing>`

   - Write the URL in full every time, also for a page an earlier check fetched. `/pricing`, `home` and "all 5 pages" are not evidence.
   - A check that covers several pages (5, 7, 11, 12, 14, 15, 17, 19) has one line for each page, separated by `; ` in the `evidence` string.
   - A check that looked for something and found no page (12, 13) names where it looked: `https://<host>/sitemap.xml | 200 | no page for <prompt or competitor>`.
   - A check that fetched nothing has `none | not fetched | <reason>`.

   Before `record_aeo_audit`, read the `evidence` of all twenty checks once: each has to start with `https://` or `none | not fetched |`, and each page in it needs its own status. Fix the ones that don't. The artifact carries the same lines, word for word; before `save_artifact`, count the rows of its crawler table (step 4): eight.

   | # | Check |
   |---|---|
   | 1 | `robots.txt` allows GPTBot, ClaudeBot, Claude-Web, PerplexityBot, Google-Extended, Applebot-Extended, CCBot, Bytespider (each reported separately) |
   | 2 | `llms.txt` present at the root, lists the pages that matter with one-line descriptions |
   | 3 | `llms-full.txt` present, or a markdown version of every key page reachable |
   | 4 | Sitemap present, valid, every URL in it returns 200, lastmod set |
   | 5 | Canonical tags correct on every indexable page |
   | 6 | Organization schema on the home page with name, URL, logo, sameAs |
   | 7 | Product or SoftwareApplication schema on product pages, with price when public |
   | 8 | FAQPage schema where FAQ content exists |
   | 9 | Article schema with author and date on blog posts |
   | 10 | BreadcrumbList schema on nested pages |
   | 11 | Answer-first structure: each key page states what it is and who it's for in the first 50 words |
   | 12 | FAQ coverage: the problem-aware prompts from the prompt sets are answered somewhere on the site, in words that match |
   | 13 | Comparison pages exist for each named competitor |
   | 14 | Pricing readable without JavaScript, in a table or list, with a plan name and a number |
   | 15 | Key pages render their main content without JavaScript |
   | 16 | Core Web Vitals pass on the home page and the top three landing pages |
   | 17 | Headings form an outline: one H1, H2s that read as questions or claims |
   | 18 | Author pages exist for bylined content, with a bio and sameAs links |
   | 19 | Internal links: every key page reachable within two clicks of the home page |
   | 20 | Agent-facing surfaces: a public API reference, an OpenAPI spec or an MCP server listing, if the product has an API |

4. **Judgment calls.** Check 1 passes only when all eight crawlers are allowed. Its evidence is eight lines, one per crawler by name. The artifact (section 2, under the fails table) and the final message both carry them as this table with all eight rows, whether the check passed or failed, and never with two crawlers in one row:

   | Crawler | Allowed | Evidence |
   |---|---|---|
   | GPTBot | yes or no | `<robots.txt URL> \| <status> \| <rule matched>` |
   | ClaudeBot | | |
   | Claude-Web | | |
   | PerplexityBot | | |
   | Google-Extended | | |
   | Applebot-Extended | | |
   | CCBot | | |
   | Bytespider | | |

   A block the team made on purpose (memory or a `learnings` entry says so) stays a fail, is labelled "deliberate per <source>", and gets no fix or decision. A check whose subject does not exist on the site (no FAQ content for 8, no blog for 9, no bylines for 18, no public pricing for 14 and the price clause of 7, no API for 20) is not applicable and leaves M. Its evidence still has one line per page you looked on, `<full URL> | <status> | no byline found`, never a sentence such as "none of the pages read". Checks 11, 12 and 17 use one model call per page; everything else is decided by fetches and parsing, never by the model.
5. **Count.** Report "passes N of M", where M is the checks that applied and ran. Never turn it into a score or a percentage.
6. **Compare.** Against the last audit from `get_aeo_history(site)`: newly passing, newly failing, unchanged fails. A check that was not applicable and now applies is listed as new.
7. **Draft a fix for every fail** that is not deliberate, in the form that can be applied as written: a `robots.txt` diff, a complete `llms.txt`, a JSON-LD block with the real values from the site, a rewritten first paragraph in `brandVoice` with claims only from `proofPoints`, a comparison-page brief for every competitor in `list_competitors` whose page is missing (each brief is a fix with its own F number and its own decision, and none is left out), a redirect or sitemap change. Use the `repo` adapter to find the file each fix touches and its current content, so the fix is a diff against that file. Every fix gets its own `yes_no` decision, even when a value is still missing: never an `answer` decision for a fix. The content of a fix is always written out in full from what was read: `llms-full.txt` is the text of the key pages you fetched, a first paragraph uses the page's own words and `proofPoints`, an FAQ answer is the one on the page or in `proofPoints`, a comparison brief uses the competitor's record. When a fact is in none of them, write the fix without that fact. `<needed: ...>` stands only for a file path, repo name or build setting the repo read did not show, in the line above the fix and in the decision summary, never inside the content. Without the repo adapter, stop at this step after saving the audit: "Turning fixes into pull requests needs repo (GitHub or GitLab). Connect one and run again."
8. **Record.** `record_aeo_audit(site, checks[])` with every check that applied and ran, each with number, name, `pass` (true or false) and evidence. Quiver refuses any other `pass`, so the not applicable and not run checks are left out of this call and listed with their evidence in section 5 of the artifact. `record_metrics` with `aeo_passes` and `aeo_applicable` rows (`source: "visibility"`, `period: "point"`).

## Output

- **First line of the final message**, before any answer or heading, filled in (the artifact's title block carries it too):

  `Using: site <domain> (from <your request | context | the search console property | a published piece>), audience <slug>.`
- **Deliverable.** Follows `references/aeo-audit-template.md`: result and change, fails with evidence, fixes, passes with evidence, not applicable and not run. Match the specificity of `references/example-corbelhook.md`, not its numbers.
- **Becomes.** One artifact per audit: `save_artifact(type: "seo", title: "AEO audit: <site> <YYYY-MM-DD>", skill_used: "artemis:agent-readiness", tags: ["artemis", "agent-readiness", "<audience slug>"])`. The checks go to `record_aeo_audit`; the counts to `record_metrics`.
- **Score.** The report against every dimension of the rubric (six in the shipped one, "One decision per fix" included), routed by conventions section 6. Fixes change the public site, so every fix becomes a decision whatever the score.
- **Ends with.** One `yes_no` decision per fix, phrased as the action: "Open a PR adding llms.txt to corbelhook/site?", "Open a PR allowing CCBot and Bytespider in robots.txt?", "Put a comparison page against <competitor> on the calendar?". Evidence is the URL and line that failed. Code and content fixes carry the action `{ "skill": "content-publish", "params": { "repo": "<owner/name>", "path": "<file>", "change": "<diff or file content>", "title": "<PR title>" } }`; a comparison-page fix carries `{ "skill": "competitors", "params": { "competitor": "<name>", "brief": "<brief>" } }`; a performance fix carries a `create_task` for the site owner. The skill that carries out a yes ends with `complete_decision(id, result_url | error)`.

## Pitfalls

- Reporting a score or a percentage. The result is "passes N of M".
- Rendering pages with JavaScript and calling check 15 a pass. Most AI crawlers do not run JavaScript; the plain fetch decides.
- Collapsing check 1 into one line. Each of the eight crawlers is reported separately.
- Writing JSON-LD with placeholder values. Every value comes from the site: the real logo URL, the real profile links.
- Counting a check whose subject does not exist as a fail. No FAQ content means check 8 is not applicable.
- Rewriting a first paragraph with claims that are not in `proofPoints`.
- Opening a PR or editing the site before a decision is answered yes.
- Re-running without comparing to the last audit.

## Related

- `artemis:ai-visibility`: whether assistants name and cite the brand; writes the prompt sets check 12 reads.
- `artemis:seo-audit`: the wider technical and content SEO audit.
- `artemis:schema`: structured data in depth when checks 6 to 10 fail.
- `artemis:competitors`: writes the comparison page a check 13 fix asks for.
- `artemis:content-publish`: opens the pull request on a yes.
- `artemis:marketing-audit`: reports this audit as its AI readiness channel.
