import { generateText } from "ai";
import { model } from "@/lib/model";

export async function analyseDocument(documentText: string) {
  const prompt = `
You are an AI Document Intelligence Assistant.

Analyze the following document and return ONLY valid JSON.

DOCUMENT:
${documentText.slice(0, 12000)}

Return the response in exactly this format:

{
  "summary": "A concise summary of the document",
  "findings": [
    {
      "title": "Finding title",
      "description": "Explanation of the finding",
      "severity": "low"
    }
  ],
  "importantPoints": [
    "Important point 1",
    "Important point 2"
  ],
  "extractedFields": {
    "documentType": "Type of document",
    "keyEntities": ["Entity 1", "Entity 2"],
    "dates": ["Date 1"],
    "numbers": ["Important number"]
  }
}

RULES:
1. Analyze ONLY the provided document.
2. Do not invent information.
3. If information is not available, use an empty array [] or "Not found".
4. The summary should be concise and useful.
5. Findings should contain important insights, issues, risks, unusual information, or notable facts.
6. Severity must be one of: "low", "medium", or "high".
7. Return ONLY JSON. Do not use markdown or explanation.
`;

  const { text } = await generateText({
    model,
    prompt,
  });

  try {
    return JSON.parse(text);
  } catch (error) {
    console.error("Failed to parse AI analysis:", text);

    return {
      summary: "Unable to generate document summary.",
      findings: [],
      importantPoints: [],
      extractedFields: {
        documentType: "Not found",
        keyEntities: [],
        dates: [],
        numbers: [],
      },
    };
  }
}