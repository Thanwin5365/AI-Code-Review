import data from "@/data/alpha-data.json";

export interface SearchResult {
  url: string;
  title: string;
  headings: string[];
  paragraphs: string[];
}

export function searchDocuments(query: string): SearchResult[] {
  const searchTerm = query.toLowerCase();

  const results = data.filter((page: SearchResult) => {
    const titleMatch = page.title.toLowerCase().includes(searchTerm);

    const headingMatch = page.headings.some((heading) =>
      heading.toLowerCase().includes(searchTerm)
    );

    const paragraphMatch = page.paragraphs.some((paragraph) =>
      paragraph.toLowerCase().includes(searchTerm)
    );

    return titleMatch || headingMatch || paragraphMatch;
  });

  return results.slice(0, 3);
}