
import data from "@/data/alpha-data.json";

export interface SearchResult {
  url: string;
  title: string;
  headings: string[];
  paragraphs: string[];
}

const stopWords = new Set([
  "the", "is", "are", "a", "an", "and", "or",
  "what", "when", "where", "who", "why", "how",
  "can", "could", "would", "should", "do", "does",
  "did", "tell", "me", "about", "please", "give",
  "show", "explain", "this", "that", "there",
  "their", "they", "it", "its", "of", "in",
  "on", "for", "to", "with", "from", "your"
]);

function getKeywords(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(
      (word) => word.length > 2 && !stopWords.has(word)
    );
}

export function searchDocuments(query: string): SearchResult[] {
  const normalizedQuery = query.toLowerCase().trim();

  if (!normalizedQuery) {
    return [];
  }

  const keywords = getKeywords(normalizedQuery);

  // Handle broad company-related questions
  const broadCompanyQuestion =
    /about (this |the )?company|about alpha data|what is alpha data|who is alpha data|tell me about/i.test(
      normalizedQuery
    );

  // For broad questions, prioritize the homepage and About Us page
  if (broadCompanyQuestion) {
    const preferredPages = data.filter((page: SearchResult) =>
      page.url === "https://www.alpha.ae/" ||
      page.url.includes("/about-us/")
    );

    if (preferredPages.length > 0) {
      return preferredPages.slice(0, 3);
    }
  }

  const scoredResults = data.map((page: SearchResult) => {
    const title = page.title.toLowerCase();
    const headings = page.headings.join(" ").toLowerCase();
    const paragraphs = page.paragraphs.join(" ").toLowerCase();

    let score = 0;

    for (const keyword of keywords) {
      if (title.includes(keyword)) {
        score += 5;
      }

      if (headings.includes(keyword)) {
        score += 3;
      }

      if (paragraphs.includes(keyword)) {
        score += 1;
      }
    }

    return { page, score };
  });

  return scoredResults
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((result) => result.page);
}
