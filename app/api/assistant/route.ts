import { NextResponse } from "next/server";
import { generateText } from "ai";

import { model } from "@/lib/model";
import { searchChunks } from "@/lib/qdrant/search";
import { ASSISTANT_SYSTEM_PROMPT } from "@/lib/assistant/prompts";

import { classifyWithAI } from "@/lib/assistant/ai-classifier";
export async function POST(request: Request) {
  try {
    const { messages, documentText, documentId } = await request.json();

if (!messages || messages.length === 0) {
  return NextResponse.json(
    {
      success: false,
      error: "Messages are required",
    },
    { status: 400 }
  );
}

const lastMessage = messages[messages.length - 1];

const question =
  lastMessage.content ??
  lastMessage.parts
    ?.filter((part: any) => part.type === "text")
    .map((part: any) => part.text)
    .join(" ") ??
  "";
  const questionType = await classifyWithAI(question);
  

console.log("Question:", question);
console.log("Type:", questionType);
// -----------------------------
// Greeting
// -----------------------------
if (questionType === "greeting") {
  return NextResponse.json({
    success: true,
    answer: "Hello! 👋 How can I help you today?",
  });
}

// -----------------------------
// Application Questions
// -----------------------------
if (questionType === "application") {
  const uploaded = documentText && documentText.trim().length > 0;

  return NextResponse.json({
    success: true,
    answer: uploaded
      ? "Yes, I have successfully received and processed your document."
      : "No document has been uploaded yet.",
  });
}

// =============================
// ADD THIS HERE
// =============================
const conversation = messages
  .map(
    (msg: { role: string; content?: string }) =>
      `${msg.role.toUpperCase()}: ${msg.content ?? ""}`
  )
  .join("\n\n");

// =============================
// General Knowledge
// =============================
if (questionType === "general") {
  const { text } = await generateText({
    model,
    system: `
You are a helpful AI assistant.

This question is NOT related to the uploaded document.

Answer normally like ChatGPT.

Choose the best format automatically.
`,
    prompt: question,
  });

  return NextResponse.json({
    success: true,
    answer: text,
  });
}
let context = "";

if (
  questionType === "document" ||
  questionType === "reasoning"
) {
  if (!documentId) {
  return NextResponse.json(
    {
      success: false,
      error: "Document ID is missing.",
    },
    { status: 400 }
  );
}
  const retrievedChunks = await searchChunks(question, documentId);
  context = retrievedChunks.join("\n\n");
}



const prompt = `
You have retrieved information from the uploaded document.

DO NOT copy the document text directly.

Instead:

- Reorganize the information.
- Use proper Markdown.
- Use headings.
- Use bullet lists.
- Use numbered lists where appropriate.
- Group similar information together.
- Make the answer look like ChatGPT.

Examples:

Question:
What are my skills?

Answer:

## Technical Skills

### Languages
- Python
- Java
- JavaScript

### Frameworks
- React
- Spring Boot

### Databases
- MySQL

### Tools
- Git
- VS Code
- Postman

Question:
What is my name?

Answer:

Thanwin

Question:
Summarize my resume.

Answer:

## Profile

...

----------------------------

Document Context:

${context}

Conversation:

${conversation}
`;

    const { text } = await generateText({
      model,
      system: ASSISTANT_SYSTEM_PROMPT,
      prompt,
    });

    return NextResponse.json({
      success: true,
      answer: text,
    });
   } catch (error) {
  console.error("Assistant API Error:");
  console.error(error);

  if (error instanceof Error) {
    console.error(error.message);
    console.error(error.stack);
  }

  return NextResponse.json(
    {
      success: false,
      error: "Failed to generate response",
    },
    { status: 500 }
  );
}
}