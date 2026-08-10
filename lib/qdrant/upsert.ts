export async function upsertChunks(
  chunks: string[],
  embeddings: number[][]
) {
  const points = chunks.map((chunk, index) => ({
    id: index + 1,
    vector: embeddings[index],
    payload: {
      text: chunk,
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

  console.log("✅ Chunks stored in Qdrant");
}