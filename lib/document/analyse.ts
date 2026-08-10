import { generateText } from "ai";
import { model } from "@/lib/model";
import { DOCUMENT_ANALYSIS_PROMPT } from "./prompts";

export async function analyseDocument(text: string) {
  const { text: analysis } = await generateText({
    model,

    system: DOCUMENT_ANALYSIS_PROMPT,

    prompt: text,
  });

  console.log("========== AI ANALYSIS RAW RESPONSE ==========");
  console.log(analysis);
  console.log("===============================================");

  try {
    // Remove markdown code fences if the AI adds them
    let cleaned = analysis.trim();

    cleaned = cleaned.replace(/^```json\s*/i, "");
    cleaned = cleaned.replace(/^```\s*/i, "");
    cleaned = cleaned.replace(/\s*```$/i, "");

    return JSON.parse(cleaned);
  } catch (error) {
    console.error("❌ AI returned invalid JSON.");
    console.error("RAW AI RESPONSE:");
    console.error(analysis);

    throw new Error("AI returned invalid JSON.");
  }
}