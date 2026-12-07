// Shortens the tool results the grader reads. Names and arguments are never shortened.

/** The most of one tool result the call log keeps. A list of every shipped rubric fits whole. The grader's own share is smaller (`fitTexts`). */
export const MAX_LOGGED_RESULT = 100_000;

/** The first `max` characters, with a note saying how much was cut. */
export function cutText(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}...(cut: ${text.length - max} more characters)`;
}

/** Shortens the longest texts first, to one shared length, until together they keep at most `budget` characters. */
export function fitTexts(texts: string[], budget: number): string[] {
  const lengths = texts.map((t) => t.length).sort((a, b) => a - b);
  let left = budget;
  for (const [i, length] of lengths.entries()) {
    const share = Math.floor(left / (lengths.length - i));
    if (length > share) return texts.map((t) => cutText(t, share));
    left -= length;
  }
  return texts;
}
