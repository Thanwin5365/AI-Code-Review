import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const { text } = await generateText({
      model: google("gemini-3.5-flash"),
      prompt: "Say only Hello",
    });

    return NextResponse.json({
      success: true,
      text,
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json({
      success: false,
      error: String(error),
    });
  }
}