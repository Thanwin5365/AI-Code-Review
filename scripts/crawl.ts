import axios from "axios";
import * as cheerio from "cheerio";
import fs from "fs";

const BASE_URL = "https://www.alpha.ae/";
function normalizeUrl(url: string): string | null {
  // Keep only Alpha Data pages
  if (!url.startsWith(BASE_URL)) {
    return null;
  }

  // Remove everything after #
  const cleanUrl = url.split("#")[0];

  return cleanUrl;
}
async function crawlPage(url: string) {
  console.log("Crawling:", url);

  const response = await axios.get(url);

  const $ = cheerio.load(response.data);

  console.log("Title:", $("title").text());
  const headings = $("h1")
    .map((_, element) => $(element).text().trim())
    .get();
  const paragraphs = $("p")
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(
      (text) =>
        text.length > 0 &&
        text !== "Read More" &&
        text !== "Let's get connected" &&
        text !== "Let’s get connected" &&
        !text.startsWith("©"),
    );
  const pageData = {
    url,
    title: $("title").text(),
    headings,
    paragraphs,
  };

  return pageData;
}
async function crawlHomePage() {
  try {
    const response = await axios.get(BASE_URL);

    console.log("Status:", response.status);

    const $ = cheerio.load(response.data);
    const links = new Set<string>();
    console.log("HTML Length:", response.data.length);

    console.log("Number of <a> tags:", $("a").length);

    const title = $("title").text();

    console.log("Website Title:", title);
    $("a").each((_, element) => {
      const href = $(element).attr("href");
      if (!href) return;
      if (href.startsWith("javascript:")) return;
      if (href.includes("linkedin.com")) return;

      if (href.includes("facebook.com")) return;

      if (href.includes("instagram.com")) return;

      if (href.includes("youtube.com")) return;

      if (href.includes("twitter.com")) return;
      const cleanUrl = normalizeUrl(href);

      if (!cleanUrl) return;

      links.add(cleanUrl);
    });
    console.log("Unique Links:", links.size);
    console.log(links);
    const pages = [];
    for (const url of links) {
      const page = await crawlPage(url);

      pages.push(page);
    }
    console.log(pages.length);
    fs.writeFileSync("data/alpha-data.json", JSON.stringify(pages, null, 2));

    console.log("JSON file created successfully!");
  } catch (error) {
    console.error("Error while crawling website:", error);
  }
}

crawlHomePage();
