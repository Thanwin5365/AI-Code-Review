import { NextResponse } from "next/server";
import { extractDocument } from "@/lib/document/extract";
import { analyseDocument } from "@/lib/document/analyse";
import { chunkText } from "@/lib/rag/chunk";
import { generateEmbedding } from "@/lib/embeddings/generate";
import { createCollection } from "@/lib/qdrant/setup";
import { upsertChunks } from "@/lib/qdrant/upsert";
import { generateText } from "ai";
import { model } from "@/lib/model";
import { searchChunks } from "@/lib/qdrant/search";

export async function POST(request: Request) {
  
  try {
    const contentType = request.headers.get("content-type") || "";

    // ============================================
    // HANDLE FILE UPLOAD (FormData)
    // ============================================
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File;

      if (!file) {
        return NextResponse.json(
          { success: false, error: "No file uploaded" },
          { status: 400 },
        );
      }

      console.log("Step 1 - Extracting PDF...");
      const extractedDocument = await extractDocument(file);

      console.log("📄 EXTRACTED DOCUMENT:", extractedDocument);
      console.log("📄 PAGES:", extractedDocument.pages);
      console.log("📄 FIRST PAGE:", extractedDocument.pages?.[0]);

      const extractedText = extractedDocument.text;
      const documentId = crypto.randomUUID();
      const documentName = file.name;
      console.log("✅ PDF extracted");

      console.log("Step 2 - Creating collection...");
      await createCollection();
      console.log("✅ Collection created");

      console.log("Step 3 - Chunking...");
      const chunks = chunkText(extractedDocument.pages);
      console.log("Chunks:", chunks.length);

      const embeddings: number[][] = [];
      for (const chunk of chunks) {
        const embedding = await generateEmbedding(chunk.text);

        embeddings.push(embedding);

        console.log(
          `Page ${chunk.pageNumber} - Chunk ${chunk.chunkIndex}:`,
          chunk.text.substring(0, 80),
        );

        console.log("Embedding Length:", embedding.length);
      }

      console.log("Step 4 - Uploading vectors...");
      await upsertChunks(chunks, embeddings, documentId, documentName);
      console.log("✅ Vectors uploaded");

      console.log("Step 5 - Starting document analysis...");

const analysis = await analyseDocument(extractedText);

console.log("Step 5 - Document analysis completed.");

console.log("Step 6 - Sending response to browser...");

      return NextResponse.json({
        success: true,
        documentId,
        documentName,
        extractedText,
        pages: extractedDocument.pages,
        analysis,
      });
    }
    // ============================================
// HANDLE CHAT (JSON)
// ============================================
if (contentType.includes("application/json")) {
  const body = await request.json();

  const {
    message,
    documentText,
    documentId,
  } = body;

  if (!message) {
    return NextResponse.json(
      { error: "Message is required" },
      { status: 400 },
    );
  }

  if (!documentId) {
    return NextResponse.json(
      {
        error:
          "Document ID is missing. Please upload the document again.",
      },
      { status: 400 },
    );
  }

  if (!documentText || documentText.trim().length === 0) {
    return NextResponse.json(
      {
        error:
          "No document has been uploaded. Please upload a document first.",
      },
      { status: 400 },
    );
  }

  console.log("📝 CHAT REQUEST:", message);
  console.log("📄 DOCUMENT ID:", documentId);

  // Step 1: Search Qdrant for relevant chunks
  console.log("🔍 Searching relevant document chunks...");

  const relevantChunks = await searchChunks(
    message,
    documentId,
  );

  console.log(
    "📚 Relevant chunks found:",
    relevantChunks.length,
  );

  console.log(
    "📊 Chunk scores:",
    relevantChunks.map((chunk) => chunk.score),
  );

  // Check if we found relevant content
  if (relevantChunks.length === 0) {
    return NextResponse.json({
      reply: "I couldn't find that information in the document.",
      sources: [],
    });
  }

  const bestScore = relevantChunks[0]?.score ?? 0;

  console.log(
    "🎯 Best similarity score:",
    bestScore,
  );

  if (bestScore < 0.35) {
    return NextResponse.json({
      reply: "I couldn't find that information in the document.",
      sources: [],
    });
  }

  // Step 3: Combine retrieved chunks
  const relevantContext = relevantChunks
    .map((chunk) => chunk.text)
    .join("\n\n---\n\n");

  // Step 4: Send relevant document content to AI
  const context = `
You are an AI Document Assistant for Alpha Data.

You help users analyze and understand their documents.

RELEVANT DOCUMENT CONTENT:
${relevantContext}

USER QUESTION:
${message}

INSTRUCTIONS:

1. Answer based ONLY on the relevant document content provided above.
2. Do not use outside knowledge.
3. If the answer is not found in the provided content, say:
   "I couldn't find that information in the document."
4. Be helpful, clear, and professional.
5. Do not mention chunks, embeddings, Qdrant, vectors, or databases.
6. Use Markdown when useful.
7. Keep the answer concise but informative.

YOUR RESPONSE:
`;

  const { text } = await generateText({
    model,
    prompt: context,
  });

  // Keep only the most relevant source from each page
const uniqueSources = Array.from(
  new Map(
    relevantChunks.map((chunk) => [
      `${chunk.documentId}-${chunk.pageNumber}`,
      {
        documentId: chunk.documentId,
        documentName: chunk.documentName,
        pageNumber: chunk.pageNumber,
        chunkIndex: chunk.chunkIndex,
        score: chunk.score,
        text: chunk.text,
      },
    ]),
  ).values(),
);

// Only show the top 2 relevant pages
const sources = uniqueSources
  .sort((a, b) => b.score - a.score)
  .slice(0, 2);

return NextResponse.json({
  reply:
    text ||
    "I couldn't generate a response. Please try again.",

  sources,
});
}
    // ============================================
    // UNSUPPORTED CONTENT TYPE
    // ============================================
    return NextResponse.json(
      { error: "Unsupported content type" },
      { status: 415 },
    );
  } catch (error) {
    console.error("❌ DOCUMENT AI ERROR:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error ? error.message : "Document processing failed",
      },
      { status: 500 },
    );
  }
}
