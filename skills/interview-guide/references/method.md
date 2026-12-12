# Method detail

## The four forces

| Force | Direction | What to find out | Probe |
|---|---|---|---|
| Push | away from the current way | What was wrong with how they did it before | "Walk me through the last time you did this before [the change they named]. What happened?" |
| Pull | toward a new way | What they had seen that drew them to it | "You mentioned [the change they named]. What had you seen, read or heard before that?" |
| Anxiety | against changing | What they worried about | "Before [the change they named], what did you check or ask about?" |
| Habit | against changing | What they already relied on | "The last time you did this, what else did you use?" |

A switch happens when push and pull together outweigh anxiety and habit. A guide that covers only push and pull will over-read demand.

Use these four probes as written, changing only "this" to the task. What the context says about a force (a failure nobody noticed, a tool they left) goes under Listen for: in the question, it would tell the interviewee the answer.

Pull is the force most often asked wrong, because hopes sound like the natural question. Ask what they noticed before a change, and hear the attraction in it. Keep the square brackets in the script: the interviewer fills them with the interviewee's own words from the timeline, so the question never claims a change they did not mention. When they named none, ask for push "The last time you did this, which step took the longest?" and for pull "What was the last thing you read, saw or were shown about how other people do this?"

## Timeline structure

The goal and the interviewee type pick the stages. Use one set, with its questions in the past tense.

**To understand a switch** (why they chose or changed something):

| Stage | Opening question | Probes |
|---|---|---|
| First thought | "Think of the last time you changed how you handle this. What was going on?" | When was it, who else was involved, what you did that day |
| Passive looking | "What did you notice or hear about options before you started looking?" | Where, from whom, what stuck |
| Active looking | "Walk me through what you did when you started looking." | Which tools or repos, what you compared, how long |
| Deciding | "How did you decide?" | Who decided, what you compared, what you did that day |
| First use | "What happened the first time you used it?" | What you tried first, what you saw, what you did next |

**For a churned user**, whatever the goal. The day they stopped is the anchor, so it comes first:

| Stage | Opening question | Probes |
|---|---|---|
| The day they stopped | "Tell me about the day you stopped using it. What were you working on?" | When was it, who else was involved, what you did next |
| Before that day | "What happened in the weeks before you stopped?" | What you tried, who you asked, what you used alongside it |
| Deciding | "How did you decide to stop?" | Who decided, what you compared, what you did that day |
| What they use now | "Tell me about the first time you did this after you stopped. What did you use?" | How you found it, what you tried first, what you saw |

**To learn how they do a task** (debugging, deploying, reviewing). These stages follow one occasion and assume no switch:

| Stage | Opening question | Probes |
|---|---|---|
| How it started | "Tell me about the last time you did this. How did it start?" | When was it, how you found out, who else was involved |
| First step | "What did you do first?" | What you opened, what you saw there |
| Working through it | "Walk me through what you did after that." | What you tried, who you asked, how long each step took |
| Finishing | "How did you know it was done?" | What you checked, who you told |
| Afterwards | "What did you do about it in the days after?" | What you wrote down, what you left as it was |

## Hypothesis probes

Start from an event you know happened: the last time they did the task, the day they started using the tool, or the day they stopped. Ask "Tell me about that day. What led up to it?", naming the event, then "What did you do next?" Listen for whether the hypothesis comes up unprompted. Its claim goes in the contradiction line, never in the question: to test whether an outage starts the search, ask about the day they started using the tool and do not mention an outage.

## Leading-question list

Rewrite any question that:

- starts with "would", "do you", "don't you", "isn't it" or "are you";
- contains the product name before the interviewee has said it;
- contains an adjective that judges the old or new way ("painful", "slow", "better", "easier");
- asks for a wish, a hope or an imagined state ("wish", "hope", "want", "expect", "picture"), even in the past tense;
- takes a feeling or a cause for granted ("What made you hesitate?");
- contains the claim of a hypothesis from section 1, in any section, the push question included;
- opens with "the next time", even about the past; write "the first time after that";
- asks about the future or about other people ("would your team use it").

Rewrites: "Would you use a CLI for this?" becomes "Tell me about the last time you needed this during an incident. What did you open first?" "What did you hope it would fix?" becomes "You mentioned [the change they named]. What had you seen or read before that?" "Which outage made you start looking?" becomes "Tell me about the day you started looking. What were you doing?"

Then check every question in the timeline, force and hypothesis sections, probes and follow-ups included: can it be answered with a date, an action, or something they saw, read or said? If the answer would be a hope, a guess or an opinion, rewrite the question and check it again.

## Time allocation, 45 minutes

| Section | Minutes |
|---|---|
| Opening and consent | 3 |
| Context of the interviewee | 5 |
| Timeline | 22 |
| Force probes | 5 |
| Hypothesis probes | 7 |
| Close | 3 |
| Total | 45 |

For 30 minutes: opening 3, context 3, timeline 14, force probes 4, hypothesis probes 4, close 2.

## Question bank by interviewee type

- Current user: "Tell me about the day you decided to try it." "When did you use it the second time, and what was going on?" "The last time you did this, what else did you use?"
- Churned user: "Tell me about the day you stopped using it." "What happened in the weeks before that?" "What do you use now for that?"
- Never tried: "Tell me about the last time you solved this problem." "What did you search for?" "What did you decide not to try, and why?"
- Evaluator: "What is on your list?" "What does a pass look like?" "Who else has a say?"

## Handling a pitch

When the interviewee proposes a feature, ask for the last time they needed it: "When did that last come up? What did you do?" Record the incident, not the feature.
