import { generateEmbedding } from "@/lib/embeddings/generate";

export async function searchChunks(question: string) {
  // Generate embedding for the user's question
  const vector = await generateEmbedding(question);

  // Search Qdrant
  const response = await fetch(
    "http://127.0.0.1:6333/collections/documents/points/search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        vector,
        limit: 3,
        with_payload: true,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(await response.text());
  }

  const data = await response.json();

  return data.result.map(
    (item: any) => item.payload.text
  );
}