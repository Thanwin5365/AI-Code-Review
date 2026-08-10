import { generateText } from "ai";
import { model } from "@/lib/model";
import { RESUME_ANALYSIS_PROMPT } from "./prompt";

export async function analyseResume(text: string) {

  const { text: analysis } = await generateText({

    model,

    system: RESUME_ANALYSIS_PROMPT,

    prompt: text,

  });

  try {

    return JSON.parse(analysis);

  } catch {

    throw new Error("AI returned invalid JSON.");

  }
}