export interface DocumentChunk {
  text: string;
  pageNumber: number;
  chunkIndex: number;
}

export async function upsertChunks(
  chunks: DocumentChunk[],
  embeddings: number[][],
  documentId: string,
  documentName: string
) {
  const points = chunks.map((chunk, index) => ({
    id: crypto.randomUUID(),

    vector: embeddings[index],

    payload: {
      text: chunk.text,
      documentId,
      documentName,
      pageNumber: chunk.pageNumber,
      chunkIndex: chunk.chunkIndex,
    },
  }));

  const response = await fetch(
    "http://127.0.0.1:6333/collections/documents/points?wait=true",
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        points,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(await response.text());
  }

  console.log(
    `✅ ${points.length} chunks stored for document: ${documentName}`
  );
}