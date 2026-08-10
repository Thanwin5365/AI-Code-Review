import { pipeline } from "@xenova/transformers";

let embedder: any;

export async function generateEmbedding(text: string): Promise<number[]> {
  if (!embedder) {
    embedder = await pipeline(
      "feature-extraction",
      "Xenova/nomic-embed-text-v1"
    );
  }

  const output = await embedder(text, {
    pooling: "mean",
    normalize: true,
  });

  return Array.from(output.data as Float32Array);
}