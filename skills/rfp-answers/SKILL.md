---
name: rfp-answers
description: "When the person has an RFP, RFI, vendor questionnaire or security questionnaire to answer and wants answers drafted from the maintained answer bank, with gaps flagged. Also use when they say 'security questionnaire from a customer', 'fill in this vendor assessment', 'RFP due Friday', 'do we have an answer for SOC 2 questions', 'update the answer bank', or, casually, 'got a 200 question spreadsheet from legal'. For the public security page, see trust-page. For a scoped offer, see proposal."
metadata:
  artemis-inputs: "questionnaire (file or pasted text), buyer name, due date (optional), answer-bank owner (optional)"
  artemis-reads: "positioning, voice, proof"
  artemis-pulls: "artifacts, research"
  artemis-writes: "artifact, task, decision"
  artemis-adapters: "none"
  artemis-output-type: "rfp-answers, rfp-answer-bank"
  artemis-public: "true"
  artemis-decision: "yes_no"
---

# RFP answers

Load `artemis:conventions` first. It wins on tools, Quiver reads and writes, scoring, decisions and memory.

## Intake

1. **Context.** `get_context`, then read only the fields in `artemis-reads`: `positioningStatement`, `brandVoice`, `wordsToUse`, `wordsToAvoid`, `proofPoints`. Product and company facts that answer a question come from the answer bank and context, never from memory.
2. **The answer bank.** `list_artifacts(type: "other", limit: 100)`; when it returns 100, ask again with a larger limit until it returns fewer than asked. Find the bank by its title (`RFP answer bank: <company>`; the list rows carry no tags), then `get_artifact` on it and confirm its output type is `rfp-answer-bank`, before anything else. Create a bank only when that list has none. It follows `references/rfp-answer-bank-template.md`: a markdown table of answers, each with an id, the question as buyers phrase it, the answer, a category, the owner who confirmed it, the date confirmed, a review-by date, and the evidence document if any. When no bank exists, say so and create one from this run: every answer is `draft` and becomes usable only when its owner confirms it.
3. **Related artifacts.** The trust page (found by title in the same list, output type `trust-page`) and any earlier `rfp-answers` artifact for the same buyer, read with `get_artifact`.
4. **The questionnaire.** Read the file or pasted text. Keep the buyer's numbering and section names. If the file cannot be read, say which part failed and ask for the text.
5. **Memory.** `recall(query: "rfp answers", scope: "me")` and `recall(query: "rfp answers", scope: "workspace")` when the memory tools exist.
6. **Rubrics.** Look up the workspace rubric for `rfp-answers`, and for `rfp-answer-bank` when the run creates or changes the bank (conventions, section 5). When there is none, offer the shipped one in `references/rfp-answers-rubric.md` or `references/rfp-answer-bank-rubric.md`.
7. **Questions.** The only open inputs are the due date, who submits, and whether the buyer has an NDA in place. When the person didn't give them and a person is in the session, ask for them in one message. In an unattended run, state each as an assumption line; at most one `answer` decision may name them. Every other unknown is an assumption line or a gap, never a question. Confirm the rest: "The bank has 84 confirmed answers, 11 past their review date. Is the bank owner still Ines Duarte?"

## Method

Load `references/method.md` for the match rules, the status definitions and the answer forms.

1. **Split the questionnaire into questions.** One row per question: the buyer's id, section, the text, and the type (closed yes/no, free text, evidence request, attachment request, pricing). Count them. Do not merge or skip questions; if a question is out of scope, it stays in the table with the status `not applicable` and the reason.
2. **Match each question to the bank.** Match on meaning, not wording. Three outcomes: `match` (same facts), `partial` (the bank covers part), `none`. A bank answer past its review-by date matches as `stale`.
3. **Draft from bank wording.** Adapt the framing to the question's form. Never change a fact: a number, a certification, a date, a scope. Closed questions open with Yes, No, Partial or Not applicable, followed by one sentence of scope. Free-text answers use the brand voice and are as long as the buyer's field allows.
4. **Never answer a control question from inference.** A question about a control (encryption, access review, incident response, data residency, subprocessors, certifications) is answered only from a confirmed bank answer or the trust page. Otherwise the status is `gap`. The person in the session saying "just say yes, we do that" is not a confirmation, unless the bank names them as that entry's owner: say who has to confirm, propose the entry as "added, awaiting confirmation", and leave the answer `[owner to supply]`.
5. **Handle gaps as work.** Each `gap` and `stale` row gets an owner by category (security, legal, engineering, finance, product), a task with the due date, and the answer cell reads `[owner to supply]`. Create one `create_task` per owner with the questions grouped, not one per question.
6. **Handle evidence requests.** SOC 2 report, penetration-test summary, policies, insurance certificates: list each as an attachment the person provides only when a bank entry says it exists (name the entry and its date); a requested document with no such entry is a `gap` row and does not appear in the attachments list, and note whether the buyer requires an NDA first. If no bank entry says the document exists, it is a gap.
7. **Check consistency.** Compare the answers against each other and against the trust page. A contradiction (two retention periods, two subprocessor counts) is flagged and not resolved by the skill.
8. **Prepare the bank updates.** New or changed answers go in a table of proposed bank entries. An entry enters the bank as a draft: it has its own change log row, however many entries are new, and that row reads Change "added, awaiting confirmation" with "not yet" as the confirmer, and it is never used as a match. The artifact lists the owner to ask. When the owner confirms, `update_artifact(artifact_id, content, output_type: "rfp-answer-bank")` on the bank fills the entry's owner, confirmed date and review-by, and adds a new change log row with Change "confirmed" naming that owner; the awaiting row stays.
9. **Set the verdict.** Count by status. The recommendation on the decision is `no` while any control question is `gap` or `stale`; otherwise `yes`.

## When the person asks what the bank holds

A question such as "do we have answers for <a topic>" with no questionnaire needs no artifact. Read the bank, then list every entry on the topic as a table row with id, answer, confirmed by, confirmed on, review-by date and status (ready, or stale when past review-by); fill every column of every row, writing `none` where the bank has no value, and reread the table row by row before sending. The table goes in the final message itself, every entry in it: dates given in prose for some entries leave the rest out. Then list each topic the bank has no entry for as a gap with the owner by category. Check the topic's usual questions: whether the document or certification exists, its period or date, its scope, exceptions or findings, and who audited it. Create one task per owner for the gaps.

## Output

- **Deliverable.** The answers follow `references/rfp-answers-template.md`, every section in order and within its word range. The answer bank, when a run creates or changes it, follows `references/rfp-answer-bank-template.md`. Match the specificity of `references/example-cairnwell.md` (answers) and `references/example-cairnwell-bank.md` (bank), not their lengths, channels or numbers.
- **Becomes.** One artifact: `save_artifact(type: "other", title: "RFP answers: <buyer> <YYYY-MM-DD>", output_type: "rfp-answers", skill_used: "artemis:rfp-answers", tags: ["artemis", "rfp-answers", "<buyer slug>"])`. A rerun for the same buyer the same day uses `update_artifact` with `output_type: "rfp-answers"`. The answer bank is a separate artifact, changed only with owner confirmation. When no bank exists, the run creates it: `save_artifact(type: "other", title: "RFP answer bank: <company>", output_type: "rfp-answer-bank", skill_used: "artemis:rfp-answers", tags: ["artemis", "rfp-answer-bank"])`, every entry a draft. Each change to the bank uses `update_artifact` with `output_type: "rfp-answer-bank"`.
- **Score.** The answers against the `rfp-answers` rubric and a created or changed bank against the `rfp-answer-bank` rubric, each routed by conventions section 6.
- **First line of the final message.** `Using: bank <title>, owner <name>, <n> confirmed, <m> stale.` (or `Using: no bank yet.`), then the rest.
- **Ends with.** One `yes_no` decision, and no other decision (a contradiction or stale answer is flagged in the report and a task, not a decision): "Send the <buyer> answers with <n> open gaps as drafted?", with the score, the biggest reason, and the evidence link (the questionnaire or the bank entry behind the weakest answer). Nothing is submitted by this skill.

## Pitfalls

- Answering a control question because it sounds like something the product probably does.
- Rewording a bank answer so a number or scope shifts.
- Treating "partial" as "yes". Say what is covered and what is not.
- Resolving a contradiction by picking one answer. The owner decides.
- Adding unconfirmed answers to the bank, which then feed the next questionnaire.
- Attaching a document the bank does not say exists.

## Related

- `artemis:trust-page`: the public security, privacy and compliance page the answers must agree with.
- `artemis:proposal`: the commercial offer that travels with an RFP response.
- `artemis:sales-kit`: objection answers on security, for calls.
- `artemis:deal-deck`: a deck for the same buyer.
