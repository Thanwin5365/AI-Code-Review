import { generateEmbedding } from "@/lib/embeddings/generate";

export interface SearchResult {
  text: string;
  score: number;
  documentId: string;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
}

export async function searchChunks(
  question: string,
  documentId: string
): Promise<SearchResult[]> {
  const vector = await generateEmbedding(question);

  const response = await fetch(
    "http://127.0.0.1:6333/collections/documents/points/search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        vector,
        limit: 5,
        with_payload: true,

        filter: {
          must: [
            {
              key: "documentId",
              match: {
                value: documentId,
              },
            },
          ],
        },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(await response.text());
  }

  const data = await response.json();

  console.log("🔵 RAW QDRANT RESULT:", data.result);

  return data.result.map((item: any) => ({
    text: item.payload.text,
    score: item.score,
    documentId: item.payload.documentId,
    documentName: item.payload.documentName,
    pageNumber: item.payload.pageNumber,
    chunkIndex: item.payload.chunkIndex,
  }));
}