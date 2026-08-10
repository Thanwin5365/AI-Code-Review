export type QuestionType =
  | "greeting"
  | "application"
  | "document"
  | "general"
  | "reasoning";

export function classifyQuestion(question: string): QuestionType {
  const q = question.toLowerCase().trim();

  const greetingPatterns = [
    /\bhello\b/,
    /\bhi\b/,
    /\bhey\b/,
    /\bgood morning\b/,
    /\bgood evening\b/,
  ];

  const applicationPatterns = [
    /did (you|u) get/,
    /did (you|u) receive/,
    /have (you|u) got/,
    /have (you|u) received/,
    /my pdf/,
    /my resume/,
    /my cv/,
    /upload/,
    /uploaded/,
    /document uploaded/,
    /receive my document/,
    /got my document/,
  ];

  const reasoningPatterns = [
    /compare/,
    /difference/,
    /advantages/,
    /disadvantages/,
    /summary/,
    /summarize/,
    /analyse/,
    /analyze/,
    /interview/,
    /cover letter/,
  ];

  const generalPatterns = [
    /weather/,
    /temperature/,
    /today/,
    /news/,
    /who is/,
    /where is/,
    /capital of/,
    /python/,
    /javascript/,
    /react/,
    /next\.?js/,
  ];

  if (greetingPatterns.some((r) => r.test(q))) {
    return "greeting";
  }

  if (applicationPatterns.some((r) => r.test(q))) {
    return "application";
  }

  if (reasoningPatterns.some((r) => r.test(q))) {
    return "reasoning";
  }

  if (generalPatterns.some((r) => r.test(q))) {
    return "general";
  }

  return "document";
}