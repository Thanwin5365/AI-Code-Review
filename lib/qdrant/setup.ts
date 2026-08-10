export async function createCollection() {
  const response = await fetch("http://127.0.0.1:6333/collections/documents", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      vectors: {
        size: 768,
        distance: "Cosine",
      },
    }),
  });

  // 200 = created
  // 409 = already exists
  if (!response.ok && response.status !== 409) {
    const error = await response.text();
    throw new Error(error);
  }

  console.log("✅ Collection ready");
}