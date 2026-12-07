// Builds the agentInstructions string the lessons and exercises API serve:
// the MDX frontmatter text, plus the quiz boilerplate (thorough pace only)
// and the shared formatting note, with `{origin}` replaced by the request
// origin in all of it.

import { withFormattingInstructions } from "./formatting-instructions";
import type { StudentProfile } from "./progress";
import { shouldIncludeQuiz, withQuizInstructions } from "./quiz-instructions";

export function replaceOrigin(text: string, origin: string): string {
  return text.replaceAll("{origin}", origin);
}

export function buildAgentInstructions(
  raw: string,
  options: {
    origin: string;
    quiz?: boolean;
    pace?: StudentProfile["pace"];
  },
): string {
  let text = raw;
  if (shouldIncludeQuiz(options.quiz ?? false, options.pace)) {
    text = withQuizInstructions(text);
  }
  return replaceOrigin(withFormattingInstructions(text), options.origin);
}
