# Example: Interview guide for Pagewire

> Match its specificity (owners named, skipped options with reasons, open decisions listed), not its channel mix, lengths or numbers.

Pagewire is an invented company that sells a webhook delivery and debugging service.

## Title block

# Interview guide: how developers debug failed webhooks

Audience: integration-engineer · Interviewee: current user, 3 to 12 months in · 45 minutes · 2025-04-02 · Owner: Imani Okafor · Quiver: artifacts/ig-0188

## 1. Goal and hypotheses

Learn how an integration engineer finds and fixes a failed webhook, and where Pagewire's replay feature enters.

| Hypothesis | Question that could return no | Evidence already in research |
|---|---|---|
| H1: engineers fix failures from the payload, not from delivery metadata | "Tell me about the last failure. What did you open first?" | Entry "Call 2025-03-11" supports; no contradiction |
| H2: replay is used within a day of the failure | "Tell me about the last time a webhook failed. What did you do next?" | None |
| H3: teams build their own retry layer before buying | "What did you have before this?" | Entry "Survey free text Feb" mixed |

## 2. Opening and consent

"Thanks for making the time. I want to hear how a recent webhook problem went, start to finish. There are no right answers and I am not demoing anything. May I record so I can take fewer notes? The recording stays in our research store; quotes are used with your role, never your name."

- Recording: ask once, wait for a yes.
- Notes: stored in the research store, roles only.
- Quotes: used in product and marketing work, attributed by role.

## 3. Context questions

1. What is your role, and which systems send you webhooks?
2. How many integrations are live?
3. Who is on call when one fails?

## 4. Timeline questions

| Stage | Opening question | Probes | Minutes |
|---|---|---|---|
| First thought | "Think of the last time you changed how you handle webhook failures. What was going on?" | When, who else was involved, what you did that day | 5 |
| Passive looking | "What had you seen or heard about options before that?" | Where, from whom | 3 |
| Active looking | "Walk me through what you did when you started looking." | Tools compared, time spent | 5 |
| Deciding | "How did you decide?" | Who decided, what you compared | 5 |
| First use | "What happened the first time you used it?" | First action, what surprised you | 4 |

## 5. Force probes

| Force | Question | Listen for | Source field |
|---|---|---|---|
| Push | "Walk me through the last time you fixed a failed webhook before [the change they named]. What happened?" | lost events, manual re-sends | switchingDynamics |
| Pull | "You mentioned [the change they named]. What had you seen, read or heard before that?" | replay, search by id | coreProblem |
| Anxiety | "Before [the change they named], what did you check or ask about?" | data residency, latency | objections |
| Habit | "The last time you fixed a failure, what else did you use?" | scripts, spreadsheets | switchingDynamics |

## 6. Hypothesis probes

H1 probe: "Tell me about the last failure. What did you open first?" Follow-up: "What did you look for there?" Contradiction: they open delivery logs and never read the payload.

H2 probe: "Tell me about the last time a webhook failed. What did you do next?" Follow-up: "How long after the failure was that?" Contradiction: they never replay it, or replay it weeks later in a batch.

H3 probe: "What did you have before this?" Follow-up: "Who built it, and who still maintains it?" Contradiction: nobody built anything; they started with the vendor.

## 7. Close

"What did I not ask that I should have?" "Who else deals with this?" "May I follow up if I have a question?" Thank them by name and say when the notes will be filed.

## Time plan

The four force probes get a little over a minute each. The three hypothesis probes get a little over two.

| Section | Minutes |
|---|---|
| 2. Opening and consent | 3 |
| 3. Context questions | 5 |
| 4. Timeline questions | 22 |
| 5. Force probes | 5 |
| 6. Hypothesis probes | 7 |
| 7. Close | 3 |
| Total | 45 |

## 8. Interviewer notes

- If they pitch a feature, ask: "When did that last come up? What did you do?"
- If the interviewee has stopped using it, open section 4 with: "Tell me about the day you stopped using it. What were you working on?"
- Leave five seconds of silence after every answer before probing.
- Cut first if short of time: section 3 question 3, the passive looking stage, H3.

| Section | What to capture | Timestamp |
|---|---|---|
| Timeline | event date, who, cost | |
| Forces | each force in their words | |
| Hypotheses | support or contradiction with the quote | |
