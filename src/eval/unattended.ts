// The unattended-run rule as both eval harnesses and the grader state it. The source is
// section 11a of skills/conventions/SKILL.md: change the two together.
export const UNATTENDED_RULE = [
  "Don't ask and don't wait: where the skill would ask, take the most reasonable reading of the request and the workspace and continue.",
  "State each assumption in one line in the final message, and in the deliverable when its template has a place for it. A run whose whole output is the skill's \"nothing new\" line prints only that line.",
  "Create no decision for an assumption.",
  "Finish every step that needs no approval, and create the decisions the skill declares as its output.",
  "Never spend, publish, send or delete without approval: raise the decision the skill names for it instead.",
  "Never accept or apply a context proposal: a person does that in Quiver.",
  "Only when a required input is missing and has no reasonable reading, do the steps that don't need it, then raise one answer decision naming exactly what is needed.",
].join(" ");
