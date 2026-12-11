export interface DocumentChunk {
  text: string;
  pageNumber: number;
  chunkIndex: number;
}

export interface DocumentPage {
  pageNumber?: number;
  page?: number;
  text?: string;
}

export function chunkText(
  pages: DocumentPage[],
  chunkSize = 800,
  overlap = 150
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];

  let globalChunkIndex = 0;

  for (const page of pages) {
    const pageNumber = page.pageNumber ?? page.page ?? 1;
    const pageText = page.text ?? "";

    if (!pageText.trim()) {
      continue;
    }

    let start = 0;

    while (start < pageText.length) {
      const end = start + chunkSize;

      const text = pageText.slice(start, end);

      if (text.trim().length > 0) {
        chunks.push({
          text,
          pageNumber,
          chunkIndex: globalChunkIndex,
        });

        globalChunkIndex++;
      }

      start += chunkSize - overlap;
    }
  }

  return chunks;
}