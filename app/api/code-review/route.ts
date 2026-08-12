import { NextResponse } from "next/server";

type ReviewRequest = {
  repository: string;
  prNumber: number;
};

type GitHubFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
};

type ReviewFinding = {
  severity: "critical" | "high" | "medium" | "low";
  category: string;
  file: string;
  line: number;
  title: string;

  problem: string;
  why_it_matters: string;
  suggestion: string;
  suggested_fix: string;

  description?: string;
  impact?: string;
  code?: string;
};

type GeminiReview = {
  summary: string;
  riskLevel: "low" | "medium" | "high" | "critical";
  walkthrough: string;
  findings: ReviewFinding[];
  positivePoints: string[];
};

function normalizeRepository(repository: string) {
  let value = repository.trim();

  value = value.replace(/^https?:\/\/github\.com\//, "");
  value = value.replace(/^github\.com\//, "");
  value = value.replace(/\.git$/, "");
  value = value.replace(/^\/+|\/+$/g, "");

  return value;
}

function cleanGeminiResponse(text: string) {
  let cleaned = text.trim();

  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.substring(7);
  }

  if (cleaned.startsWith("```")) {
    cleaned = cleaned.substring(3);
  }

  if (cleaned.endsWith("```")) {
    cleaned = cleaned.substring(0, cleaned.length - 3);
  }

  return cleaned.trim();
}

function createChangeGroups(files: GitHubFile[]) {
  const groups: Record<string, string[]> = {
    Frontend: [],
    "Backend APIs": [],
    "AI / RAG": [],
    Configuration: [],
    Other: [],
  };

  for (const file of files) {
    const path = file.filename.toLowerCase();

    if (
      path.startsWith("app/api/") ||
      path.includes("/api/") ||
      path.includes("route.ts") ||
      path.includes("route.js")
    ) {
      groups["Backend APIs"].push(file.filename);
      continue;
    }

    if (
      path.startsWith("lib/") ||
      path.includes("qdrant") ||
      path.includes("rag") ||
      path.includes("embedding") ||
      path.includes("assistant") ||
      path.includes("resume") ||
      path.includes("document")
    ) {
      groups["AI / RAG"].push(file.filename);
      continue;
    }

    if (
      path.endsWith(".tsx") ||
      path.endsWith(".jsx") ||
      path.startsWith("components/")
    ) {
      groups["Frontend"].push(file.filename);
      continue;
    }

    if (
      path === "package.json" ||
      path === "package-lock.json" ||
      path === ".env.example" ||
      path === ".gitignore" ||
      path.includes("config")
    ) {
      groups["Configuration"].push(file.filename);
      continue;
    }

    groups["Other"].push(file.filename);
  }

  return Object.entries(groups)
    .filter(([, files]) => files.length > 0)
    .map(([name, files]) => ({
      name,
      files,
    }));
}

function getLineFromPatch(patch: string | undefined) {
  if (!patch) {
    return 1;
  }

  const match = patch.match(/@@ -\d+(?:,\d+)? \+(\d+)/);

  if (!match) {
    return 1;
  }

  return Number(match[1]);
}
function getChangedLineNumbers(patch: string | undefined) {
  if (!patch) {
    return [];
  }

  const lines = patch.split("\n");
  const changedLines: number[] = [];

  let currentNewLine = 0;

  for (const line of lines) {
    const header = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);

    if (header) {
      currentNewLine = Number(header[1]);
      continue;
    }

    if (line.startsWith("+") && !line.startsWith("+++")) {
      changedLines.push(currentNewLine);
      currentNewLine++;
      continue;
    }

    if (line.startsWith("-") && !line.startsWith("---")) {
      continue;
    }

    currentNewLine++;
  }

  return changedLines;
}
function verifyFinding(finding: ReviewFinding, files: GitHubFile[]) {
  const file = files.find((item) => item.filename === finding.file);

  if (!file) {
    return {
      valid: false,
      reason: "The reported file does not exist in the Pull Request.",
    };
  }

  if (!Number.isInteger(finding.line) || finding.line <= 0) {
    return {
      valid: false,
      reason: "The finding does not contain a valid line number.",
    };
  }

  const changedLines = getChangedLineNumbers(file.patch);

  if (changedLines.length > 0 && !changedLines.includes(finding.line)) {
    return {
      valid: false,
      reason:
        "The reported line is not part of the changed lines in the Pull Request.",
    };
  }

  if (!finding.title.trim()) {
    return {
      valid: false,
      reason: "The finding does not contain a title.",
    };
  }

  if (!finding.problem.trim()) {
    return {
      valid: false,
      reason: "The finding does not contain a problem description.",
    };
  }

  return {
    valid: true,
    reason: "",
  };
}

export async function POST(request: Request) {
  try {
    console.log("========== CODE REVIEW START ==========");

    const body = (await request.json()) as Partial<ReviewRequest>;

    console.log("Received body:", body);

    const repository = normalizeRepository(body.repository || "");
    const prNumber = Number(body.prNumber);

    console.log("Repository:", repository);
    console.log("PR Number:", prNumber);

    // --------------------------------------------------
    // VALIDATION
    // --------------------------------------------------

    if (!repository) {
      return NextResponse.json(
        {
          success: false,
          error: "Repository is required.",
        },
        { status: 400 },
      );
    }

    if (!repository.includes("/")) {
      return NextResponse.json(
        {
          success: false,
          error: "Repository must be in owner/repository format.",
        },
        { status: 400 },
      );
    }

    if (!Number.isInteger(prNumber) || prNumber <= 0) {
      return NextResponse.json(
        {
          success: false,
          error: "A valid Pull Request number is required.",
        },
        { status: 400 },
      );
    }

    const githubToken = process.env.GITHUB_TOKEN;
    const geminiApiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    const geminiModel = process.env.GEMINI_MODEL || "gemini-3.6-flash";

    if (!githubToken) {
      console.error("GITHUB_TOKEN is missing");

      return NextResponse.json(
        {
          success: false,
          error:
            "GITHUB_TOKEN is missing. Add GITHUB_TOKEN to .env.local and restart the server.",
        },
        { status: 500 },
      );
    }

    if (!geminiApiKey) {
      console.error("GOOGLE_GENERATIVE_AI_API_KEY is missing");

      return NextResponse.json(
        {
          success: false,
          error:
            "GOOGLE_GENERATIVE_AI_API_KEY is missing. Add it to .env.local and restart the server.",
        },
        { status: 500 },
      );
    }

    console.log("Gemini model:", geminiModel);

    // --------------------------------------------------
    // STEP 1 - GET PULL REQUEST
    // --------------------------------------------------

    console.log("Step 1 - Fetching Pull Request...");

    const prUrl = `https://api.github.com/repos/${repository}/pulls/${prNumber}`;

    const prResponse = await fetch(prUrl, {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });

    if (!prResponse.ok) {
      const errorText = await prResponse.text();

      console.error("GitHub PR error:", prResponse.status, errorText);

      if (prResponse.status === 404) {
        return NextResponse.json(
          {
            success: false,
            error: `GitHub could not find PR #${prNumber} in ${repository}.`,
            details: errorText,
          },
          { status: 404 },
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: "Unable to fetch the Pull Request from GitHub.",
          details: errorText,
        },
        { status: prResponse.status },
      );
    }

    const pullRequest = await prResponse.json();

    console.log("PR found:", pullRequest.title);

    // --------------------------------------------------
    // STEP 2 - GET CHANGED FILES
    // --------------------------------------------------

    console.log("Step 2 - Fetching changed files...");

    const filesUrl = `https://api.github.com/repos/${repository}/pulls/${prNumber}/files?per_page=100`;

    const filesResponse = await fetch(filesUrl, {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      cache: "no-store",
    });

    if (!filesResponse.ok) {
      const errorText = await filesResponse.text();

      console.error("GitHub files error:", filesResponse.status, errorText);

      return NextResponse.json(
        {
          success: false,
          error: "Unable to fetch Pull Request files from GitHub.",
          details: errorText,
        },
        { status: filesResponse.status },
      );
    }

    const files = (await filesResponse.json()) as GitHubFile[];

    console.log(`Changed files: ${files.length}`);

    // --------------------------------------------------
    // STEP 3 - BUILD CHANGE GROUPS
    // --------------------------------------------------

    console.log("Step 3 - Grouping changed files...");

    const groups = createChangeGroups(files);

    console.log(
      "Change groups:",
      groups.map((group) => group.name),
    );

    // --------------------------------------------------
    // STEP 4 - BUILD CODE CONTEXT
    // --------------------------------------------------

    console.log("Step 4 - Building code context...");

    const readableFiles = files.filter((file) => file.patch);

    if (readableFiles.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No readable code changes were found in this Pull Request.",
        },
        { status: 400 },
      );
    }

    const MAX_TOTAL_CONTEXT = 100000;
    const MAX_FILE_PATCH = 8000;

    let totalContextLength = 0;

    const contextParts: string[] = [];

    for (const file of readableFiles) {
      if (!file.patch) {
        continue;
      }

      if (totalContextLength >= MAX_TOTAL_CONTEXT) {
        break;
      }

      const startingLine = getLineFromPatch(file.patch);

      let patch = file.patch;

      if (patch.length > MAX_FILE_PATCH) {
        patch =
          patch.slice(0, MAX_FILE_PATCH) +
          "\n\n[This file's patch was shortened because it is very large. Do not assume the file is incomplete.]";
      }

      const fileContext = `
==================================================
FILE: ${file.filename}
STATUS: ${file.status}
ADDITIONS: ${file.additions}
DELETIONS: ${file.deletions}
CHANGES: ${file.changes}
FIRST CHANGED LINE: ${startingLine}
==================================================

${patch}
`;

      if (totalContextLength + fileContext.length > MAX_TOTAL_CONTEXT) {
        break;
      }

      contextParts.push(fileContext);
      totalContextLength += fileContext.length;
    }

    const limitedCodeContext = contextParts.join("\n");

    console.log("Context characters:", limitedCodeContext.length);

    console.log(
      "Files included in AI context:",
      contextParts.length,
      "of",
      readableFiles.length,
    );

    console.log("Context characters:", limitedCodeContext.length);

    // --------------------------------------------------
    // STEP 5 - GEMINI REVIEW
    // --------------------------------------------------

    console.log("Step 5 - Sending code to Gemini...");

    const prompt = `
You are a senior software engineer performing a professional
GitHub Pull Request review.

You are NOT a programming teacher.

You are NOT a chatbot giving generic coding advice.

You are reviewing a real Pull Request.

Your review should behave like a professional automated
code review tool.

==================================================
PULL REQUEST
==================================================

Repository:
${repository}

Pull Request:
#${prNumber}

Title:
${pullRequest.title}

Author:
${pullRequest.user?.login || "Unknown"}

Description:
${pullRequest.body || "No description provided."}

Changed files:
${files.length}

==================================================
REVIEW OBJECTIVE
==================================================

Analyze the ACTUAL CHANGED CODE.

Focus on issues that could affect the application.

Look for:

- Bugs
- Incorrect logic
- Runtime errors
- Security vulnerabilities
- Authentication problems
- Authorization problems
- Input validation problems
- API contract mismatches
- Error handling problems
- Null / undefined problems
- Async problems
- Performance problems
- Resource leaks
- Incorrect state management
- Breaking changes
- Maintainability problems
- Duplicate logic
- Missing edge-case handling
- Incorrect assumptions
- Test gaps when they create a realistic risk

Do NOT complain about harmless stylistic preferences.

Do NOT report an issue just because code could theoretically
be written differently.

Do NOT generate generic recommendations.

Every finding must be supported by the changed code.
==================================================
CONTEXT LIMITATION RULE
==================================================

The code provided below may contain only the changed portions
of files, and very large patches may be shortened.

If a file's provided patch ends abruptly, DO NOT assume that
the real source file is incomplete.

Only report a syntax error or truncated-file problem when the
provided changed code itself clearly demonstrates the error.

Never report "the file is truncated" merely because the
provided review context ends.

Do not invent missing code.

If there is insufficient evidence to determine whether an
issue exists, do not report the finding.

==================================================
FALSE POSITIVE RULE
==================================================

Before reporting a finding, ask:

1. Is the problem actually visible in the provided code?
2. Could the code work correctly as written?
3. Is this merely a style preference?
4. Is there enough evidence to confidently report it?
5. Would this matter to a developer reviewing this PR?

If the answer is uncertain, DO NOT report the finding.

Prefer fewer accurate findings over many questionable findings.

==================================================
SEVERITY
==================================================

critical:
A serious problem that can cause major security,
data-loss, production, or application failure.

high:
A significant bug, security problem, or reliability issue
that should normally be fixed before merging.

medium:
A real issue that should be addressed but is less urgent.

low:
A minor but useful improvement with a concrete reason.

==================================================
FINDING LOCATION
==================================================

The "file" must be the exact changed filename.

The "line" must be a numeric line number.

Use the GitHub diff hunk information to identify the
approximate changed line.

Only report a line that is actually represented in the
provided changed code.

Do not use the end of the provided context as evidence
that the source file ends there.

Do not invent filenames.

Do not use line 0.

==================================================
WALKTHROUGH
==================================================

Write a short PR walkthrough explaining:

- What the PR changes
- Which major areas were changed
- How the changes connect together
- Anything important a reviewer should understand

This should read like a human reviewer explaining
the PR to another developer.

==================================================
CHANGE GROUPS
==================================================

The application will separately group files into:

${groups.map((group) => `${group.name}: ${group.files.join(", ")}`).join("\n")}

Use these groups when explaining the PR.

==================================================
OUTPUT
==================================================

Return ONLY valid JSON.

Do not use markdown.

Do not wrap the JSON in \`\`\`.

Return exactly:

{
  "summary": "Short overall review summary.",
  "riskLevel": "low",
  "walkthrough": "Human-readable explanation of the PR.",
  "findings": [
    {
      "severity": "high",
      "category": "bug",
      "file": "app/example/page.tsx",
      "line": 25,
      "title": "Short specific issue title",
      "problem": "Explain the actual problem.",
      "why_it_matters": "Explain the practical impact.",
      "suggestion": "Explain how the developer should address it.",
      "suggested_fix": "Provide a concise corrected code example when useful."
    }
  ],
  "positivePoints": [
    "Specific thing implemented well."
  ]
}

If there are no real problems:

"findings": []

==================================================
CHANGED CODE
==================================================

${limitedCodeContext}
`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`;

    const geminiResponse = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    });

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();

      console.error("Gemini error:", geminiResponse.status, errorText);

      return NextResponse.json(
        {
          success: false,
          error: "Gemini code analysis failed.",
          details: errorText,
        },
        { status: 500 },
      );
    }

    const geminiData = await geminiResponse.json();

    const generatedText =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!generatedText) {
      console.error("Gemini returned no text:", geminiData);

      return NextResponse.json(
        {
          success: false,
          error: "Gemini returned an empty review.",
        },
        { status: 500 },
      );
    }

    console.log("Gemini response received.");

    // --------------------------------------------------
    // STEP 6 - PARSE REVIEW
    // --------------------------------------------------

    console.log("Step 6 - Parsing Gemini review...");

    let review: GeminiReview;

    try {
      const cleanedText = cleanGeminiResponse(generatedText);

      review = JSON.parse(cleanedText) as GeminiReview;
    } catch (parseError) {
      console.error("Could not parse Gemini JSON:", generatedText);

      console.error("Parse error:", parseError);

      return NextResponse.json(
        {
          success: false,
          error: "Gemini returned an invalid review format.",
          raw: generatedText,
        },
        { status: 500 },
      );
    }

    // --------------------------------------------------
    // STEP 7 - VERIFY REVIEW FINDINGS
    // --------------------------------------------------

    console.log("Step 7 - Verifying review findings...");

    if (!review || typeof review !== "object") {
      return NextResponse.json(
        {
          success: false,
          error: "Gemini returned an invalid review object.",
        },
        { status: 500 },
      );
    }

    if (!Array.isArray(review.findings)) {
      review.findings = [];
    }

    if (!Array.isArray(review.positivePoints)) {
      review.positivePoints = [];
    }

    if (!review.summary) {
      review.summary = "The Pull Request was analyzed successfully.";
    }

    if (!review.walkthrough) {
      review.walkthrough = review.summary;
    }

    if (!["low", "medium", "high", "critical"].includes(review.riskLevel)) {
      review.riskLevel = "medium";
    }

    // --------------------------------------------------
    // NORMALIZE FINDINGS
    // --------------------------------------------------

    const normalizedFindings: ReviewFinding[] = review.findings
      .filter(
        (finding) =>
          finding &&
          typeof finding === "object" &&
          finding.title &&
          finding.file,
      )
      .map((finding) => ({
        ...finding,

        severity: finding.severity || "medium",

        category: finding.category || "code",

        line:
          Number.isInteger(finding.line) && finding.line > 0 ? finding.line : 1,

        problem:
          finding.problem || "Potential issue identified in the changed code.",

        why_it_matters:
          finding.why_it_matters ||
          "This issue may affect the reliability or maintainability of the application.",

        suggestion:
          finding.suggestion ||
          "Review this section and address the identified issue.",

        suggested_fix: finding.suggested_fix || "",
      }));

    // --------------------------------------------------
    // VERIFY EACH FINDING
    // --------------------------------------------------

    const verifiedFindings: ReviewFinding[] = [];

    const rejectedFindings: {
      title: string;
      file: string;
      line: number;
      reason: string;
    }[] = [];

    for (const finding of normalizedFindings) {
      const verification = verifyFinding(finding, files);

      if (verification.valid) {
        verifiedFindings.push({
          ...finding,
          description: finding.problem,
          impact: finding.why_it_matters,
          code: finding.suggested_fix,
        });

        console.log(
          `Verified finding: ${finding.title} (${finding.file}:${finding.line})`,
        );
      } else {
        rejectedFindings.push({
          title: finding.title,
          file: finding.file,
          line: finding.line,
          reason: verification.reason,
        });

        console.log(
          `Rejected finding: ${finding.title} - ${verification.reason}`,
        );
      }
    }

    review.findings = verifiedFindings;

    console.log("Gemini findings:", normalizedFindings.length);

    console.log("Verified findings:", verifiedFindings.length);

    console.log("Rejected findings:", rejectedFindings.length);
    // --------------------------------------------------
    // STEP 8 - VERIFY FINDINGS
    // --------------------------------------------------

    console.log("Step 8 - Verifying review findings...");

    if (review.findings.length > 0) {
      const verificationPrompt = `
You are a senior engineer performing the final verification
of an automated GitHub Pull Request review.

The first AI reviewer identified the findings below.

Your job is NOT to create new findings.

Your only job is to determine whether each finding is
actually supported by the provided changed code.

==================================================
RULES
==================================================

Keep a finding ONLY when:

1. The problem is actually visible in the provided code.
2. The finding is related to the Pull Request changes.
3. There is enough evidence to support the finding.
4. It is not merely a coding-style preference.
5. The issue could realistically affect the application.
6. The file exists in the provided changed files.
7. The reported line is reasonably related to the change.

Reject a finding when:

- It is based on missing code.
- It assumes code that was not provided.
- It is only a style preference.
- It is speculative.
- It describes a theoretical problem without evidence.
- It incorrectly assumes the file is incomplete because
  the AI context was shortened.
- It refers to a file that is not part of the Pull Request.
- The reported issue cannot be confirmed from the changed code.

Prefer rejecting uncertain findings.

Do NOT create new findings.

==================================================
CHANGED CODE
==================================================

${limitedCodeContext}

==================================================
FINDINGS TO VERIFY
==================================================

${JSON.stringify(review.findings, null, 2)}

==================================================
OUTPUT
==================================================

Return ONLY valid JSON.

Return exactly:

{
  "verifiedFindings": [
    {
      "index": 0,
      "verified": true,
      "reason": "Short explanation of why the finding is supported."
    }
  ]
}

For rejected findings:

{
  "index": 1,
  "verified": false,
  "reason": "Short explanation of why the finding is not sufficiently supported."
}

Every finding must have exactly one verification result.

Do not create additional findings.
`;

      try {
        const verificationResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: verificationPrompt,
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0,
                responseMimeType: "application/json",
              },
            }),
          },
        );

        if (!verificationResponse.ok) {
          const verificationError = await verificationResponse.text();

          console.error(
            "Verification Gemini error:",
            verificationResponse.status,
            verificationError,
          );

          console.log("Verification failed. Keeping original findings.");
        } else {
          const verificationData = await verificationResponse.json();

          const verificationText =
            verificationData?.candidates?.[0]?.content?.parts?.[0]?.text;

          if (verificationText) {
            try {
              const cleanedVerification = cleanGeminiResponse(verificationText);

              const verificationResult = JSON.parse(cleanedVerification);

              const verifiedFindings = Array.isArray(
                verificationResult?.verifiedFindings,
              )
                ? verificationResult.verifiedFindings
                : [];

              const originalFindings = review.findings;

              const rejectedFindings = verifiedFindings.filter(
                (item: any) => item?.verified === false,
              );

              review.findings = originalFindings.filter((_finding, index) => {
                const result = verifiedFindings.find(
                  (item: any) => item?.index === index,
                );

                return result?.verified === true;
              });

              console.log("Verified findings:", review.findings.length);

              console.log("Rejected findings:", rejectedFindings.length);
            } catch (verificationParseError) {
              console.error(
                "Could not parse verification response:",
                verificationParseError,
              );

              console.log(
                "Verification parsing failed. Keeping original findings.",
              );
            }
          } else {
            console.log(
              "Verification returned no text. Keeping original findings.",
            );
          }
        }
      } catch (verificationError) {
        console.error("Verification request failed:", verificationError);

        console.log("Keeping original findings because verification failed.");
      }
    }

    // --------------------------------------------------
    // STEP 9 - RETURN RESULT
    // --------------------------------------------------

    console.log("Findings:", review.findings.length);

    console.log("Risk:", review.riskLevel);

    console.log("========== CODE REVIEW COMPLETE ==========");

    return NextResponse.json({
      success: true,

      repository,

      pr: {
  number: prNumber,
  title: pullRequest.title,
  author: pullRequest.user?.login || "Unknown",
  repository,
  url: pullRequest.html_url,
  state: pullRequest.state,
  changedFiles: files.length,
  headSha: pullRequest.head?.sha,
},

      review: {
        summary: review.summary,

        riskLevel: review.riskLevel,

        walkthrough: review.walkthrough,

        findings: review.findings,

        positivePoints: review.positivePoints,

        groups,

        verification: {
          totalAnalyzed: normalizedFindings.length,

          verified: verifiedFindings.length,

          rejected: rejectedFindings.length,
        },
      },
    });
  } catch (error) {
    console.error("CODE REVIEW ROUTE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unexpected code review error.",
      },
      { status: 500 },
    );
  }
}
