import { convertToModelMessages, streamText, UIMessage } from "ai";
import { model } from "@/lib/model";
import { searchDocuments } from "@/lib/search";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  // Latest user message
  const lastMessage = messages[messages.length - 1];

  const question =
    lastMessage?.parts
      ?.filter((part) => part.type === "text")
      .map((part) => part.text)
      .join(" ") ?? "";

  // Search your Alpha Data JSON
  const results = searchDocuments(question);

  // Build context
  const context = results
    .map(
      (page) => `
Title: ${page.title}

Headings:
${page.headings.join("\n")}

Content:
${page.paragraphs.join("\n")}
`
    )
    .join("\n\n-----------------\n\n");

  const result = streamText({
    model,

    system: `
You are Alpha Data's AI assistant.

Answer ONLY using the information below.

If the answer is not available, reply:

"I couldn't find that information on the Alpha Data website."

Website Context:

${context}
`,

    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}