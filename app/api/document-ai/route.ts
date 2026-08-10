import { NextResponse } from "next/server";
import { extractDocument } from "@/lib/document/extract";
import { analyseDocument } from "@/lib/document/analyse";
import { chunkText } from "@/lib/rag/chunk";
import { generateEmbedding } from "@/lib/embeddings/generate";
import { createCollection } from "@/lib/qdrant/setup";
import { upsertChunks } from "@/lib/qdrant/upsert";
import { generateText } from "ai";
import { model } from "@/lib/model";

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
          { status: 400 }
        );
      }

      console.log("Step 1 - Extracting PDF...");
      const extractedText = await extractDocument(file);
      console.log("✅ PDF extracted");

      console.log("Step 2 - Creating collection...");
      await createCollection();
      console.log("✅ Collection created");

      console.log("Step 3 - Chunking...");
      const chunks = chunkText(extractedText);
      console.log("Chunks:", chunks.length);

      const embeddings: number[][] = [];
      for (const chunk of chunks) {
        const embedding = await generateEmbedding(chunk);
        embeddings.push(embedding);
        console.log("Chunk:", chunk.substring(0, 80));
        console.log("Embedding Length:", embedding.length);
      }

      console.log("Step 4 - Uploading vectors...");
      await upsertChunks(chunks, embeddings);
      console.log("✅ Vectors uploaded");

      const analysis = await analyseDocument(extractedText);

      return NextResponse.json({
        success: true,
        extractedText,
        analysis,
      });
    }

    // ============================================
    // HANDLE CHAT (JSON)
    // ============================================
    if (contentType.includes("application/json")) {
      const body = await request.json();
      const { message, documentText } = body;

      if (!message) {
        return NextResponse.json(
          { error: "Message is required" },
          { status: 400 }
        );
      }

      if (!documentText || documentText.trim().length === 0) {
        return NextResponse.json(
          { error: "No document has been uploaded. Please upload a document first." },
          { status: 400 }
        );
      }

      console.log("📝 CHAT REQUEST:", message);
      console.log("📄 DOCUMENT LENGTH:", documentText.length);

      // Build context with document
      const context = `
You are an AI Document Assistant for Alpha Data. You help users analyze and understand their documents.

DOCUMENT CONTENT:
${documentText.slice(0, 6000)}

USER QUESTION: ${message}

INSTRUCTIONS:
1. Answer based ONLY on the document content provided above
2. If the answer is not in the document, say "I couldn't find that information in the document."
3. Be helpful, concise, and professional
4. Use the document content to provide accurate answers

YOUR RESPONSE:`;

      const { text } = await generateText({
        model,
        prompt: context,
      });

      return NextResponse.json({
        reply: text || "I couldn't generate a response. Please try again.",
      });
    }

    // ============================================
    // UNSUPPORTED CONTENT TYPE
    // ============================================
    return NextResponse.json(
      { error: "Unsupported content type" },
      { status: 415 }
    );

  } catch (error) {
    console.error("❌ DOCUMENT AI ERROR:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Document processing failed",
      },
      { status: 500 }
    );
  }
}