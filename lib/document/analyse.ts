import { generateText } from "ai";
import { model } from "@/lib/model";

export async function analyseDocument(text: string) {
  const { text: analysis } = await generateText({
    model,

    system: `
You are an AI Document Intelligence assistant.

Analyse the uploaded document and produce a structured report.

Your response must contain:

1. Summary
2. Key Points
3. Risks (if any)
4. Recommendations

Keep the response professional and easy to read.
`,

    prompt: text,
  });

  return analysis;
}