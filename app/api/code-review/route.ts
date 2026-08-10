import { NextResponse } from "next/server";
import { generateText } from "ai";
import { model } from "@/lib/model";

export async function POST(req: Request) {
  try {
    const { prUrl } = await req.json();

    if (!prUrl) {
      return NextResponse.json(
        { summary: "GitHub Pull Request URL is required.", errors: [], correctCode: "" },
        { status: 400 }
      );
    }

    // 1. Parse GitHub PR URL (e.g., https://github.com/owner/repo/pull/123)
    const match = prUrl.match(/github\.com\/([^\/]+)\/([^\/]+)\/pull\/(\d+)/);
    if (!match) {
      return NextResponse.json(
        { summary: "Invalid GitHub Pull Request URL format.", errors: [], correctCode: "" },
        { status: 400 }
      );
    }

    const [, owner, repo, pullNumber] = match;
    const token = process.env.GITHUB_TOKEN;

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    // 2. Fetch PR Files from GitHub API
    const prFilesRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}/files`,
      { headers }
    );

    if (!prFilesRes.ok) {
      throw new Error(`Failed to fetch PR files from GitHub. Ensure your GITHUB_TOKEN is valid and the PR is public/accessible.`);
    }

    const filesData = await prFilesRes.json();
    
    // Extract file names and their code changes (patch diffs)
    const diffSummary = filesData.map((file: any) => `
File: ${file.filename}
Status: ${file.status} (Additions: ${file.additions}, Deletions: ${file.deletions})
Patch Diff:
${file.patch || "No textual diff available (binary or empty file)"}
    `).join("\n\n");

    if (!diffSummary.trim()) {
      return NextResponse.json(
        { summary: "This Pull Request contains no code changes to analyze.", errors: [], correctCode: "" },
        { status: 400 }
      );
    }

    // 3. Send Diff to Gemini for CodeRabbit-style Static Analysis
    const prompt = `
You are an expert AI code reviewer acting like CodeRabbit.

Pull Request Changes:
${diffSummary}

Perform a rigorous static analysis of these changes. Return ONLY valid JSON with no markdown formatting, no code fences, and no conversational text.

Return exactly this structure:
{
  "summary": "Professional executive summary of the pull request changes, highlighting architectural impacts.",
  "score": 8,
  "securityIssues": [
    "Security finding 1 (if any)"
  ],
  "performanceIssues": [
    "Performance finding 1 (if any)"
  ],
  "complexity": {
    "time": "O(N)",
    "space": "O(1)"
  },
  "errors": [
    {
      "line": 3,
      "message": "Explain the exact bug or code smell on this line."
    }
  ],
  "correctCode": "Provide refactored or corrected code snippet for the PR."
}
`;

    const { text } = await generateText({
      model,
      prompt,
    });

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("AI did not return a valid JSON object.");
    }

    const result = JSON.parse(jsonMatch[0]);

    return NextResponse.json({
      summary: typeof result.summary === "string" ? result.summary : "Analysis complete.",
      score: typeof result.score === "number" ? result.score : undefined,
      securityIssues: Array.isArray(result.securityIssues) ? result.securityIssues : [],
      performanceIssues: Array.isArray(result.performanceIssues) ? result.performanceIssues : [],
      complexity: result.complexity || undefined,
      errors: Array.isArray(result.errors) ? result.errors : [],
      correctCode: typeof result.correctCode === "string" ? result.correctCode : "",
    });

  } catch (error) {
    console.error("GitHub PR Review Error:", error);
    return NextResponse.json(
      {
        summary: error instanceof Error ? error.message : "Internal server error during PR review.",
        errors: [],
        correctCode: "",
      },
      { status: 500 }
    );
  }
}