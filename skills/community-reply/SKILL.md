---
name: community-reply
description: "When the person wants a reply drafted to a thread in a community, forum, subreddit, Discord, Slack group or Hacker News: in the brand's voice, answer first, one link at most, affiliation disclosed. Also use when they say 'draft a reply to this thread', 'someone asked about us on Reddit', 'how should we answer this', 'reply to this HN comment', or 'respond to this post'. For finding which threads to answer, see community-marketing. For approved posts going out on LinkedIn or X, see social-publish."
metadata:
  artemis-inputs: "thread, platform, audience"
  artemis-reads: "positioning, audience, messaging, voice, proof, competitors, objections"
  artemis-pulls: "content, research, competitors"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "community-reply"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# Community reply

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

This skill drafts one reply to one thread. It never posts. The `community` adapter reads channels and does not write to them, so a person posts an approved reply by hand.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `coreProblem`, the audience entry, `messagingPillars`, `keyDifferentiators`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `customerLanguage`, `proofPoints`, `competitiveLandscape`, `whyAlternativesFallShort`, `objections` when present.
2. **Thread.** The text of the thread, pasted by the person: the original post, the replies so far, the poster's handle, the platform and the link. A question the person states in their own message counts as the thread text. A link alone is not enough; no declared tool reads it. When only a link came, do steps 1, 3, 4 and 5, then stop before drafting. The final message has these two lines, filled in: "I can't open the link. Paste the thread text (the post and its replies), and tell me who is replying and in what role, for the disclosure line." and "Audience: <slug>, from context." Unattended (conventions section 11a, point 6), also raise the first line as one `answer` decision.
3. **Lists.**
   - `list_content` for docs, guides and posts that could answer the question.
   - `list_research_entries` for the same question asked before, and for the audience's phrasing.
   - `list_competitors` and `get_competitor` only when the thread names a competitor.
4. **Memory.** `recall(query: "community replies", scope: "me")` and `recall(query: "community replies", scope: "workspace")` when the memory tools exist. Platform rules the team learned (for example, a subreddit that bans links) come back here.
5. **Rubric.** Call `get_rubric(output_type: "community-reply")` (conventions, section 5), not `social_content`. When there is none, use the shipped one in `references/community-reply-rubric.md`.
6. **Questions.** Ask only what Quiver and the thread didn't answer: the platform if it is not obvious, and who is replying (name and role), because the disclosure line depends on it. Never ask for the audience. Pick exactly one slug: the one the person named, else the entry in context closest to the thread's community, else the first entry. Write it as a line `Audience: <slug>` in every final message and in the decision's summary. Unattended, take the writer and role from the request, or write as an employee speaking for the company, and list that as an assumption.

## Method

Load `references/method.md` for the thread types, the disclosure lines and platform notes.

1. **Read the whole thread.** Note the asker's question in their words, what they already tried, the register (terse, friendly, angry), the community's rules if the person pasted them, and every reply already given. The reply must add something no earlier reply says.
2. **Decide whether to reply.** Reply only when all three hold: there is a concrete answer to give, every fact in it is sourced, and the community allows vendor replies. If one fails, do not draft. Say which one failed in two lines, save nothing and raise no decision. Other options are "reply without a link" and "reply with the person's personal view, not the brand's"; choose and state which.
3. **Classify the thread.** Give it one class. When a thread fits several, take the first that fits in this order: complaint about the product, complaint about a competitor or the category, recommendation request, question, show-and-tell, off-topic. A thread that runs down a competitor and also asks what to use is a complaint about a competitor. The class sets the shape in `references/method.md`.
4. **Write the answer first.** For a how-to question, sentence one after the disclosure is an instruction that starts with a verb and names the whole fix ("Do X so that Y"), and sentence two is the next instruction or the setting that makes it work. When earlier replies already named the fix, sentence one is still an instruction: say how to do it, with the detail they left out. For another thread type, sentence one answers the question in the asker's terms and sentence two says how or why. Never use either sentence to describe the cause ("the problem is", "the part to change is", "this happens because"); that goes third or later. The first two sentences answer what was asked, in the asker's terms, and stand on their own with the link removed. Put the product in only where it is the answer.
5. **Disclose.** When the reply mentions the product, a competitor or anything the writer sells, the first line says who is writing and for which company. For an employee, copy this line and change only the product name: "Disclosure: I work on <product>." For an employee giving a personal view, add "This is my own view." For a founder: "Disclosure: I'm the founder of <product>." Never write as a bystander.
6. **Choose at most one link.** Prefer a docs page or guide that solves the asker's problem over a homepage or pricing page. If `list_content` has nothing that fits, send no link, and call `create_task` for "Write the doc this thread needed: <question>" when `list_research_entries` shows the question has come up before.
7. **Handle competitors honestly.** State only facts from `competitiveLandscape`, `get_competitor` or a cited source. Do not disparage. When the asker's need is outside what the product does, say so and stop. When the asker asks whether the product does something and no source in context, content or research supports it, the reply says plainly that there is no documented support for it today. Never say it is planned, and give no date. Still draft the short reply and end with the decision.
8. **Match the register.** Replies are shorter and plainer than brand content: 40 to 180 words unless the asker wants code. Use `customerLanguage`. No em dashes, no hype, no sign-off line. A thread that is angry gets an acknowledgment of the specific problem, then the fix or the honest limit.
9. **Source every claim.** The claims table lists each factual statement and each piece of technical advice with its source. A source is a context field, a content record, a research entry, a competitor record or a line in the thread. The writer's own knowledge, "general practice" and "engineering recommendation" are not sources: delete that sentence from the draft, and from the table, before saving.
10. **Check the draft.** Reread its first two sentences alone. For a how-to question, both must tell the asker what to do. Rewrite them when either one explains the cause instead.
11. **Score and route.** Against the rubric, by conventions section 6.

A run that drafts a reply ends with the one `yes_no` in the Output section. Unattended, a missing detail (platform rules, link, writer) is an assumption line in the final message, never a second decision.

## Output

- **Deliverable.** Follows `references/community-reply-template.md`, every section in order and within its word range. Match the specificity of `references/example-quillmark.md`, not its lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "social_content", title: "Community reply: <platform> <thread slug> <YYYY-MM-DD>", skill_used: "artemis:community-reply", tags: ["artemis", "community-reply", "<audience slug>"])`. A second reply to the same thread the same day updates the same artifact. A missing doc becomes a `create_task` with a due date.
- **Score.** Against the rubric, routed by conventions section 6.
- **Ends with.** One `yes_no` decision: "Post this reply to <thread title> on <platform> as drafted?" with the score, the biggest reason, and the thread link as evidence. Its action:

```json
{
  "skill": "decisions",
  "params": {
    "mode": "handoff",
    "artifact_id": "art_90d3be",
    "platform": "reddit",
    "thread_url": "https://www.reddit.com/r/node/comments/1abcd23/typesafe_email_templates/"
  }
}
```

  A yes hands the final text to the person to post. The person gives the URL of the posted reply, and the `decisions` skill completes the decision with it.

## Pitfalls

- Drafting a reply to a thread whose answer the team cannot source.
- Opening with the product. The first sentence answers the question.
- Two links, a tracking link or a link to the homepage.
- Replying as a bystander when the writer works for the company.
- Repeating what an earlier reply already said.
- A reply longer than the question it answers.

## Related

- `artemis:community-marketing`: which communities and threads to be in.
- `artemis:social-publish`: carries out approved LinkedIn and X posts.
- `artemis:competitors`: the facts to use when a thread names a competitor.
- `artemis:decisions`: shows the pending decision and records the posted link.
