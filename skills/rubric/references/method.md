# Rubric method detail

## Where a dimension comes from

| Source | Example answer | Dimension it becomes |
|---|---|---|
| The skill's method steps | launch: "lead with the change, then who it is for" | Change first |
| Interview question 1 (reader and next action) | "An SRE reads it and decides whether to upgrade" | Upgrade decision support |
| Question 2 (one they'd ship) | "It had the exact command" | Runnable example |
| Question 3 (one they'd never ship) | "It opened with our funding" | becomes a sure-no line, not a dimension |
| Question 4 (stop in ten seconds) | "Three paragraphs before the point" | Time to point |
| Question 5 (checkable) | "Every number links to its source" | Evidence |

A property that is either present or absent belongs in Sure yes or Sure no. A property with degrees belongs in a dimension.

## Writing the score guide

Each level describes what a reader sees in the output, so two people scoring the same output pick the same level.

| Level | Describes | Weak wording | Usable wording |
|---|---|---|---|
| 0 | absent or wrong | "poor" | "No command appears anywhere." |
| 2 | present, weak in a way a reader notices | "somewhat clear" | "A command appears but needs a flag the post never names." |
| 4 | clear and correct, minor gaps | "good" | "The command runs as written; output isn't shown." |
| 5 | a reader acts without asking a question | "excellent" | "The command runs as written and the expected output follows it." |

Levels 1 and 3 are not written; a scorer uses them for in-between cases.

## Maps to

One of: Discovery, First Impression, Onboarding Setup, First Value, Adoption, Expansion, Advocacy (the developer journey); Acquisition, Activation, Retention, Referral, Revenue (AARRR); or Cross-cutting for properties every output needs (voice, evidence). A rubric with every dimension Cross-cutting is not tied to the output's job; at least half should map to a stage.

## Thresholds

The routing score is `total / max * 10`. With six dimensions (max 30), `high: 8` means 24 or more; `low: 5` means under 15.

| The person says | high | low |
|---|---|---|
| default | 8 | 5 |
| "most should come to me" | 9 | 5 |
| "only flag the bad ones" | 8 | 4 |

## File format

The rubric shown to the person is the format of `skills/_template/references/deliverable-rubric.md`, with these frontmatter values:

```yaml
---
output_type: launch-kit
audience: any
shipped: false
high: 8
low: 5
---
```

The body keeps, in order: the H1 `# <Deliverable> rubric`, the scoring paragraph, `## Dimensions` with one `### <n>. <Name>` per dimension, `## Total`, `## Sure yes`, `## Sure no`, `## Shape`.

## Saved form

Quiver's rubric type stores the same parts as one JSON object and refuses Markdown. Pass it as the `content` string, with every dimension and line of the rubric shown:

```json
{
  "output_type": "launch-kit",
  "audience": "platform-engineers",
  "shipped": false,
  "high": 8,
  "low": 5,
  "dimensions": [
    {
      "name": "Runnable example",
      "scored": "Whether the reader can run the command as written.",
      "guide": { "0": "No command appears.", "2": "A command appears but needs a flag the post never names.", "4": "The command runs as written; output isn't shown.", "5": "The command runs and the expected output follows it." },
      "maps_to": "First Value"
    }
  ],
  "sure_yes": ["Opens with the command the reader runs."],
  "sure_no": ["Uses a word from `wordsToAvoid`."],
  "shape_prompt": "<the Shape section>"
}
```

Leave `audience` out when the rubric covers every audience. Quiver reads any value there, `any` included, as the name of one audience.
