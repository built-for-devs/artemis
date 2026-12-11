---
name: ambassador-program
description: "When the person wants to design a champions or ambassador program: who qualifies, what they are asked to do, what they get, how they apply and how they are welcomed. Also use when they say 'ambassador program', 'champions program', 'developer advocates from the community', 'how do we reward our top members', 'application and welcome flow for champions', 'what do we give ambassadors', or casually 'we want a champions thing'. For the community itself, see community-marketing. For referral rewards, see referrals."
metadata:
  artemis-inputs: "audience, the behaviours wanted (optional), team hours per week available, budget per year (optional), program owner"
  artemis-reads: "positioning, audience, voice, proof, learnings"
  artemis-pulls: "research, quotes, content, artifacts"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "ambassador-program"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Ambassador program

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only: `positioningStatement`, the audience entry (`audiences.<slug>`, else `icpDefinition`), `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`, `learnings` when present.
2. **Lists.** `list_artifacts`, then `get_artifact` on the newest one titled "Community health: ..." (a `community-health-report`: who already helps, and how often) and on any `community-marketing` artifact (where the community lives and its rules). `list_research_entries` and `list_quotes` for members who praise the product unprompted or describe helping others. `list_content` for posts, talks and examples written by people outside the team.
3. **Memory.** `recall(query: "ambassador or champions program", scope: "me")` and `recall(query: "ambassador or champions program", scope: "workspace")` when the memory tools exist.
4. **Rubric.** `get_rubric(output_type: "ambassador-program", audience: <slug>)`. When the workspace has none, offer the shipped one in `references/ambassador-program-rubric.md`.
5. **Questions.** Ask for nothing beyond three things, and only for those the person and Quiver did not answer: the behaviours the team wants, the owner and the hours per week that person has, and the budget per year with its source. In an unattended run never ask for an engineer contact, a channel, a tool or a date, in a decision or in the artifact's Open decisions: write what the plan assumes instead ("Assumes the community's main forum"). Confirm context in one line where it speaks: "Context says the audience is platform engineers and the community is the Oakline forum. Still right?" In an unattended run, take the audience and community from context, take the behaviours from `learnings` or the request, and when the owner, hours or budget are missing raise one `answer` decision that names only the missing ones among those three; then draft the rest.

## Method

Load `references/method.md` for the criteria format, benefit costing, the disclosure rule and the review test.

1. **Name the goal and the constraint.** The goal is one or two behaviours the team wants more of (answering questions, writing posts, testing betas, giving structured feedback, speaking). The constraint is the program owner's hours per week. A program the owner can't run in those hours is redesigned smaller, not left as drafted. Map the goal to the Advocacy stage and to the business reason in `learnings` or `activeHypotheses`.
2. **Find who already does the behaviour.** From the latest `community-health-report` (helpers by answers given), quotes, research entries and external content. Count them. This number sets the size of the first cohort and the realism of the criteria: criteria that the existing helpers don't meet are too strict.
3. **Write criteria as observable facts.** Each criterion is something a reviewer can check from public activity or the application: "gave 10 or more answers to other members in the last 90 days", "published one post or talk about the product", "uses it in production, stated in the application". No criterion about follower count or seniority. Each criterion lists the evidence base from step 2.
4. **Define up to three roles.** Each role has a behaviour, a measurable commitment and a review point: Helper (answers questions), Writer (publishes), Tester (tries betas and files structured feedback). A role with no commitment is dropped.
5. **Cost the benefits.** List what the team can give and what each costs: early access (no cost), a direct channel with engineers (engineering hours per week), a named listing on the site (consent required), conference tickets or swag (a budget amount the person supplies), credits. Never invent a budget. Offer only a benefit that has a cost line and a source: a number with its unit and the budget or hours the person gave, or "none" with source "no spend" for a benefit that costs nothing (early access, a listing with consent). A benefit with no such source (a direct channel with an engineer when no engineer or hours were named, tickets when no budget was given) is not in the Benefits table, not even as a row marked "not offered"; list it only under Open decisions as "not offered until <the source it needs> is named". Rewards for individual posts or answers are skipped, since they shift behaviour toward volume.
6. **Write the rules.** Conduct rule from the community's rules; a disclosure line that ambassadors use when posting about the product, because they receive benefits; no speaking for the company on pricing, release dates or security; no access to private data; how an ambassador leaves and what happens to inactive ones.
7. **Design the application and welcome flow.** At most 6 application fields. Review criteria and the reviewer. A response commitment the owner can meet: in the Application step table add the line "Owner time: <applications per week> x <minutes each> + welcomes + monthly calls = <hours> of <owner hours> per week", with every term already in minutes per week (a monthly call of 60 minutes is written as 15) so the terms as printed add up to the total, and shorten the response commitments or the cohort until the total fits. A welcome message of 80 to 120 words in `brandVoice`. A first-week checklist of three items: join the private channel, meet the engineer contact, pick a first behaviour.
8. **Set the measures and the review test.** Three measures with sources (threads answered, content published, feedback items filed) and a quarterly keep, change or stop test.
9. **List skipped options.** Points and leaderboards, paid per-post rewards, open applications with no criteria, a tiered ladder. Each with the reason. When the request asks for points, a leaderboard or a payment per post or answer, decline each by name in the artifact and in the final message with its consequence in one line (a score makes members optimize for points; a payment per post rewards volume and weakens trust in the answers), leave it out of the design, and offer what the method has instead (a role with a numeric commitment and a quarterly review).
10. **Consent for named members.** When the request names members, or the report lists handles, the artifact keeps counts only ("3 members named by the person, consent not recorded") and no handle appears in the artifact (its assumptions and open decisions too), in any decision, or in the final message. Consent is recorded only when a research entry, quote or task in Quiver says the member agreed to be named. For the members without it, call `create_task` for the owner now (the owner's name and "owner" in the first line of the description, `assignee_id` when Quiver gave an id for them), as internal work created before the decision (title "Ask <n> members for consent to be named", the handles go in the task description only), whatever the decision's answer will be.
11. **Save and raise one decision.** The consent task above already exists; a yes creates the program's tasks for the owner; the skill opens no applications and contacts no one.

## Output

- **Deliverable.** Follows `references/ambassador-program-template.md`, every section in order and within its word range. Match the specificity of `references/example-oakline.md`, not its roles, lengths or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "Ambassador program: <audience name> <YYYY-MM-DD>", skill_used: "artemis:ambassador-program", tags: ["artemis", "ambassador-program", "<audience slug>"])`. A same-day rerun for the same audience uses `update_artifact`.
- **Score.** Against the rubric, routed by conventions section 6. Public results always become a decision.
- **Ends with.** One `yes_no` decision: "Adopt the Oakline Stewards program as drafted and open applications?" with the score, the biggest reason and the evidence link.

```json
{
  "type": "yes_no",
  "question": "Adopt the Oakline Stewards program as drafted and open applications?",
  "summary": "Three roles, six existing helpers meet the criteria, 5 owner hours per week, 3,000 USD per year for conference tickets.",
  "artifact_id": "a_2f7c13",
  "evidence_url": "https://app.quiver.example/artifacts/a_6a90de",
  "recommend": "yes",
  "reason": "The criteria are met by six members who answer threads in the forum, and the owner's hours cover the review and welcome flow.",
  "score": 8,
  "action": { "skill": "ambassador-program", "params": { "step": "create-tasks", "owner": "Priya Natarajan" } }
}
```

On a yes, the carry-out step runs `create_task` for the owner: publish the application page, review the first applications, send the welcome message. It completes the decision with the task link. The skill does not publish the page or contact a member.

When `create_decision` does not exist, end the artifact with the Decisions block from conventions section 9.

End the run with the artifact link, a coverage line (community reports found, helper count and its source, quotes read), the score and the decisions.

## Pitfalls

- A program built on a wish list of benefits with no budget or hours behind them.
- Criteria set by seniority or follower counts. Check behaviour.
- Paying for individual answers or posts. It rewards volume and weakens trust in the answers.
- Ambassadors who post about the product with no disclosure line.
- A leaderboard. It turns help into a score.
- A response promise the owner can't keep: an applicant who waits teaches the community what the program is worth.
- Naming members in the artifact who haven't agreed. Use counts before consent exists.
- Finishing without checking: counts stated for every criterion, every benefit costed or moved to Open decisions, the owner-time line fits the hours, declined requests named.

## Related

- `artemis:community-marketing`: where the community lives and how it works.
- `artemis:community-health`: the report that finds who already helps.
- `artemis:referrals`: reward structures for referrals, which this program leaves out.
- `artemis:credits-program`: credits and grants for startups, students and open source.
- `artemis:brand-guidelines`: the voice the welcome message follows.
