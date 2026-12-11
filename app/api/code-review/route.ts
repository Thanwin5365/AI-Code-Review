import { NextResponse } from "next/server";
import { getGitHubAccessToken } from "@/lib/auth/github-session";
import {
  scanRepository,
  type RepositoryFile,
} from "@/lib/repository-scanner";
import {
  buildDependencyGraph,
  findCircularDependencies,
} from "@/lib/dependency-graph";

import {
  getCachedRepository,
  getRepositorySnapshot,
  saveRepositorySnapshot,
  updateRepositorySnapshot,
  type RepositoryDatabaseFile,
} from "@/lib/repository-database"; 

import { verifyFindings } from "@/lib/code-review/verifyFindings";
import { analyzeRepositoryRelationships } from "@/lib/repository-relationships";
import { analyzeApiContracts } from "@/lib/repository-api-contracts";
import { analyzeRepositoryImpact } from "@/lib/repository-impact";
import { validateRepositoryBuild } from "@/lib/repository-validation";

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries = 3,
  timeoutMs = 30000,
): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= retries; attempt++) {
    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      console.log(`GitHub request attempt ${attempt}/${retries}:`, url);

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      return response;
    } catch (error) {
      clearTimeout(timeout);

      lastError = error;

      console.error(
        `GitHub request failed on attempt ${attempt}/${retries}:`,
        error,
      );

      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("GitHub request failed after multiple attempts.");
}
async function getRepositoryFileContent(
  repository: string,
  filePath: string,
  commitSha: string,
  githubToken: string,
): Promise<string> {
  const url =
    `https://api.github.com/repos/${repository}` +
    `/contents/${filePath}?ref=${commitSha}`;

  const response = await fetchWithRetry(
    url,
    {
      headers: {
        Authorization: `Bearer ${githubToken}`,
        Accept: "application/vnd.github+json",
      },
    },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to fetch repository file: ${filePath}`,
    );
  }

  const data = await response.json();

  if (!data.content) {
    return "";
  }

  return Buffer.from(
    data.content,
    "base64",
  ).toString("utf8");
}

type ReviewRequest = {
  repository: string;
  prNumber: number;
};

type GitHubFile = {
  filename: string;
  previous_filename?: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  sha: string;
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

  // Real source code from GitHub
  code?: string[];
  codeStartLine?: number;
};

type GeminiReview = {
  summary?: string;
  riskLevel?: "low" | "medium" | "high" | "critical";
  walkthrough?: string;
  findings?: ReviewFinding[];
  positivePoints?: string[];

  analysis?: {
    bugs?: boolean;
    security?: boolean;
    performance?: boolean;
    codeQuality?: boolean;
    tests?: boolean;
  };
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
function getSourceCodeSnippet(
  filePath: string,
  lineNumber: number,
  repositoryFiles: {
    path: string;
    content: string;
  }[],
) {
  const repositoryFile = repositoryFiles.find((file) => file.path === filePath);

  if (!repositoryFile || !repositoryFile.content) {
    return {
      code: [],
      codeStartLine: Math.max(1, lineNumber - 5),
    };
  }

  const lines = repositoryFile.content.split(/\r?\n/);

  const contextBefore = 5;
  const contextAfter = 5;

  const startLine = Math.max(1, lineNumber - contextBefore);

  const endLine = Math.min(lines.length, lineNumber + contextAfter);

  const code = lines.slice(startLine - 1, endLine);

  return {
    code,
    codeStartLine: startLine,
  };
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
async function postFindingsToGitHub(
  repository: string,
  prNumber: number,
  commitSha: string,
  findings: ReviewFinding[],
  githubToken: string,
  summary: string,
) {
  const reviewComments = findings.map((finding) => ({
    path: finding.file,
    line: finding.line,
    side: "RIGHT",
    body: [
      `### 🤖 AI Code Review — ${finding.severity?.toUpperCase() || "MEDIUM"}`,
      "",
      `**${finding.title}**`,
      "",
      `**Problem**`,
      finding.problem,
      "",
      `**Why this matters**`,
      finding.why_it_matters,
      "",
      `**Suggested approach**`,
      finding.suggestion,
      ...(finding.suggested_fix
        ? ["", "**Suggested fix**", "```", finding.suggested_fix, "```"]
        : []),
    ].join("\n"),
  }));

  if (reviewComments.length === 0) {
    return {
      success: true,
      posted: 0,
      message: "No findings to post.",
    };
  }

  const reviewUrl = `https://api.github.com/repos/${repository}/pulls/${prNumber}/reviews`;

  const response = await fetch(reviewUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${githubToken}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({
      commit_id: commitSha,
      body:
        `## 🤖 AI Code Review\n\n${summary}\n\n` +
        `Found **${findings.length} verified finding(s)** in this Pull Request.`,
      event: "COMMENT",
      comments: reviewComments,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();

    console.error("GitHub review posting failed:", response.status, errorText);

    return {
      success: false,
      posted: 0,
      message: "Failed to post review to GitHub.",
      details: errorText,
    };
  }

  const result = await response.json();

  console.log(`GitHub review posted successfully. Review ID: ${result.id}`);

  return {
    success: true,
    posted: reviewComments.length,
    reviewId: result.id,
    message: "Review posted to GitHub successfully.",
  };
}
function selectImpactAwareRepositoryFiles(
  repositoryFiles: {
    path: string;
    content: string;
  }[],
  changedFileNames: Set<string>,
  repositoryImpacts: {
    file: string;
    impactScore: number;
    impactLevel: string;
    directDependents: string[];
    indirectDependents: string[];
    apiDependents: string[];
    exportDependents: string[];
  }[],
) {
  const impactMap = new Map(
    repositoryImpacts.map((impact) => [impact.file, impact]),
  );

  const selected = new Map<
    string,
    {
      path: string;
      content: string;
      priority: number;
      reason: string;
    }
  >();

  // --------------------------------------------------
  // PRIORITY 1 - CHANGED FILES
  // --------------------------------------------------

  for (const file of repositoryFiles) {
    if (!changedFileNames.has(file.path)) {
      continue;
    }

    selected.set(file.path, {
      path: file.path,
      content: file.content,
      priority: 1000,
      reason: "Changed in Pull Request",
    });
  }

 
  // --------------------------------------------------
  // PRIORITY 2 - IMPACT-ANALYZED FILES
  // --------------------------------------------------

  for (const impact of repositoryImpacts) {
    const file = repositoryFiles.find(
      (item) => item.path === impact.file
    );

    if (!file) {
      continue;
    }

    // Do not replace the priority of changed files.
    if (changedFileNames.has(file.path)) {
      continue;
    }

    let priority = impact.impactScore;
    let reason = "Repository impact analysis";

    if (impact.directDependents.length > 0) {
      priority += 30;
      reason = "Direct dependent of changed code";
    }

    if (impact.indirectDependents.length > 0) {
      priority += 15;
    }

    if (impact.apiDependents.length > 0) {
      priority += 25;
      reason = "API-related dependency";
    }

    if (impact.exportDependents.length > 0) {
      priority += 20;
    }

    selected.set(file.path, {
      path: file.path,
      content: file.content,
      priority,
      reason,
    });
  } // PRIORITY 2 LOOP ENDS HERE


  // --------------------------------------------------
  // PRIORITY 3 - ALL REMAINING REPOSITORY SOURCE FILES
  // --------------------------------------------------

  const sourceExtensions = [
    ".ts", ".tsx", ".js", ".jsx",
    ".cs", ".csproj", ".sql", ".json",
    ".html", ".css", ".scss", ".py",
    ".dart", ".xml", ".yml", ".yaml"
  ];

  const excludedDirectories = [
    "node_modules/",
    "bin/",
    "obj/",
    "dist/",
    "build/",
    ".next/",
    "coverage/",
    ".git/"
  ];

  for (const file of repositoryFiles) {
    if (selected.has(file.path)) {
      continue;
    }

    const path = file.path.toLowerCase();

    const isSourceFile = sourceExtensions.some(
      (extension) => path.endsWith(extension)
    );

    const normalizedPath = path.replace(/\\/g, "/");

const isExcluded = excludedDirectories.some(
  (directory) => normalizedPath.includes(`/${directory}`) ||
                 normalizedPath.startsWith(directory)
);

    if (!isSourceFile || isExcluded || !file.content) {
      continue;
    }

    selected.set(file.path, {
      path: file.path,
      content: file.content,
      priority: 100,
      reason: "Full repository source code analysis"
    });
  }



 
  // --------------------------------------------------
  // SORT BY IMPACT
  // --------------------------------------------------

  const result = [...selected.values()].sort((a, b) => b.priority - a.priority);

  // --------------------------------------------------
  // LIMIT CONTEXT
  // --------------------------------------------------

  const MAX_REPOSITORY_FILES = 40;
  const MAX_REPOSITORY_CONTEXT = 180000;

  const finalFiles: typeof result = [];

  let totalCharacters = 0;

  for (const file of result) {
    if (finalFiles.length >= MAX_REPOSITORY_FILES) {
      break;
    }

    if (totalCharacters + file.content.length > MAX_REPOSITORY_CONTEXT) {
      continue;
    }

    finalFiles.push(file);

    totalCharacters += file.content.length;
  }

  return {
    files: finalFiles,
    totalCharacters,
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

    let githubToken: string;

try {
  githubToken = await getGitHubAccessToken();
} catch (error) {
  console.error("GitHub authentication error:", error);

  return NextResponse.json(
    {
      success: false,
      error:
        "GitHub is not connected or your session has expired. Please connect your GitHub account again.",
      code: "GITHUB_NOT_CONNECTED",
    },
    { status: 401 },
  );
}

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

    const prResponse = await fetchWithRetry(prUrl, {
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

    const filesResponse = await fetchWithRetry(filesUrl, {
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
// STEP 4A - LOAD OR UPDATE REPOSITORY
// --------------------------------------------------

console.log("Step 4A - Loading repository...");

const repositoryBranch =
  pullRequest.head?.ref ||
  pullRequest.base?.ref ||
  "main";

const repositoryCommitSha =
  pullRequest.head?.sha || "";

let repositoryFiles: RepositoryDatabaseFile[];

// --------------------------------------------------
// CHECK FOR EXACT COMMIT CACHE
// --------------------------------------------------

console.log("Checking Repository Code Database...");

const cachedRepository = await getCachedRepository(
  repository,
  repositoryBranch,
  repositoryCommitSha,
);

// --------------------------------------------------
// CACHE HIT
// --------------------------------------------------

if (cachedRepository) {
  console.log(
    "Repository found in database with same commit SHA.",
  );

  console.log(
    `Loading ${cachedRepository.files.length} files from Repository Code Database.`,
  );

  repositoryFiles = cachedRepository.files;
}

// --------------------------------------------------
// CACHE MISS
// --------------------------------------------------

else {
  console.log(
    "Repository not found with current commit SHA.",
  );

  // ------------------------------------------------
  // CHECK FOR PREVIOUS REPOSITORY SNAPSHOT
  // ------------------------------------------------

  const previousRepository =
    await getRepositorySnapshot(
      repository,
      repositoryBranch,
    );

  // ----------------------------------------------
  // FIRST TIME REPOSITORY
  // ----------------------------------------------

  if (!previousRepository) {
    console.log(
      "No previous repository found.",
    );

    console.log(
      "Scanning entire repository from GitHub...",
    );

    repositoryFiles = await scanRepository(
      repository,
      repositoryBranch,
      githubToken,
    );

    console.log(
      `Repository scan complete. Files scanned: ${repositoryFiles.length}`,
    );

    console.log(
      "Saving entire repository to Repository Code Database...",
    );

    await saveRepositorySnapshot(
      repository,
      repositoryBranch,
      repositoryCommitSha,
      repositoryFiles,
    );

    console.log(
      "Repository successfully saved to Repository Code Database.",
    );
  }

  // ----------------------------------------------
  // REPOSITORY ALREADY EXISTS - INCREMENTAL UPDATE
  // ----------------------------------------------

  else {
    console.log(
      "Previous repository snapshot found.",
    );

    console.log(
      `Previous commit SHA: ${previousRepository.commitSha}`,
    );

    console.log(
      `New commit SHA: ${repositoryCommitSha}`,
    );

    console.log(
      "Updating only changed repository files...",
    );

    // Create a copy of the old repository
    repositoryFiles = [
      ...previousRepository.files,
    ];

    // Create fast lookup map
    const fileMap = new Map(
      repositoryFiles.map((file) => [
        file.path,
        file,
      ]),
    );

    // --------------------------------------------
    // PROCESS CHANGED FILES
    // --------------------------------------------

    for (const changedFile of files) {
      const filePath =
        changedFile.filename;

      console.log(
        `Processing ${changedFile.status}: ${filePath}`,
      );

      // ------------------------------------------
      // DELETED FILE
      // ------------------------------------------

      if (
        changedFile.status === "removed"
      ) {
        fileMap.delete(filePath);

        console.log(
          `Deleted from database: ${filePath}`,
        );

        continue;
      }

      // ------------------------------------------
      // RENAMED FILE
      // ------------------------------------------

      if (
        changedFile.status === "renamed"
      ) {
        const oldPath =
          changedFile.previous_filename;

        if (oldPath) {
          fileMap.delete(oldPath);

          console.log(
            `Removed old file path: ${oldPath}`,
          );
        }
      }

      // ------------------------------------------
      // ADDED / MODIFIED / RENAMED
      // ------------------------------------------

      const content =
        await getRepositoryFileContent(
          repository,
          filePath,
          repositoryCommitSha,
          githubToken,
        );

      fileMap.set(
  filePath,
  {
    path: filePath,
    sha: changedFile.sha,
    size: content.length,
    content,
  },
);

      console.log(
        `Updated repository file: ${filePath}`,
      );
    }

    // Convert Map back to array
    repositoryFiles =
      Array.from(
        fileMap.values(),
      );

    console.log(
      `Incremental repository update complete.`,
    );

    console.log(
      `Total repository files: ${repositoryFiles.length}`,
    );

    // --------------------------------------------
    // SAVE UPDATED REPOSITORY
    // --------------------------------------------

    console.log(
      "Saving updated repository snapshot...",
    );

    await updateRepositorySnapshot(
      repository,
      repositoryBranch,
      repositoryCommitSha,
      repositoryFiles,
    );

    console.log(
      "Repository Code Database successfully updated.",
    );
  }
}
    // --------------------------------------------------
    // STEP 4B - ANALYZE REPOSITORY RELATIONSHIPS
    // --------------------------------------------------

    console.log("Step 4B - Analyzing repository relationships...");

    const repositoryRelationships =
      analyzeRepositoryRelationships(repositoryFiles);

    console.log("Repository relationships:", repositoryRelationships.length);

    // --------------------------------------------------
    // STEP 4B.25 - BUILD DEPENDENCY GRAPH
    // --------------------------------------------------

    console.log("Step 4B.25 - Building dependency graph...");

    const dependencyGraph = buildDependencyGraph(repositoryRelationships);

    const circularDependencies = findCircularDependencies(dependencyGraph);
    const repositoryImpacts = analyzeRepositoryImpact(
      repositoryFiles,
      repositoryRelationships,
    );
    const validation = await validateRepositoryBuild(
      repository,
      pullRequest.head?.sha || "",
      githubToken,
    );

    const buildValidation = validation.build;

    const testValidation = validation.tests;

    console.log("Dependency graph nodes:", dependencyGraph.nodes.length);

    console.log("Dependency graph edges:", dependencyGraph.edges.length);

    console.log("Circular dependency cycles:", circularDependencies.length);

    for (const cycle of circularDependencies) {
      console.log("Circular dependency:", cycle.join(" -> "));
    }
    // --------------------------------------------------
    // STEP 4B.5 - ANALYZE API CONTRACTS
    // --------------------------------------------------

    console.log("Step 4B.5 - Analyzing API contracts...");

    const apiContracts = analyzeApiContracts(
      repositoryFiles,
      repositoryRelationships,
    );

    console.log("API contracts:", apiContracts.length);
    // --------------------------------------------------
    // STEP 4B.75 - ANALYZE REPOSITORY IMPACT
    // --------------------------------------------------

    console.log("Repository impact entries:", repositoryImpacts.length);
    // --------------------------------------------------
// STEP 4C - BUILD FULL REPOSITORY CONTEXT
// --------------------------------------------------

console.log("Step 4C - Building full repository context...");

const repositoryMetadata = {
  repository,
  branch: repositoryBranch,
  commitSha: repositoryCommitSha,
  totalFiles: repositoryFiles.length,
};

const changedFilesContext = files.map((file) => ({
  path: file.filename,
  status: file.status,
  additions: file.additions,
  deletions: file.deletions,
  changes: file.changes,
}));

const fullRepositoryContext = {
  metadata: repositoryMetadata,

  repositoryFiles,

  pullRequest: {
    number: prNumber,
    title: pullRequest.title,
    branch: repositoryBranch,
    commitSha: repositoryCommitSha,
  },

  changedFiles: changedFilesContext,

  relationships: repositoryRelationships,

  dependencyGraph,

  circularDependencies,

  apiContracts,

  repositoryImpacts,

  buildValidation,

  testValidation,
};

console.log("========================================");
console.log("FULL REPOSITORY CONTEXT");
console.log("========================================");

console.log(
  "Repository:",
  fullRepositoryContext.metadata.repository,
);

console.log(
  "Branch:",
  fullRepositoryContext.metadata.branch,
);

console.log(
  "Commit SHA:",
  fullRepositoryContext.metadata.commitSha,
);

console.log(
  "Repository files:",
  fullRepositoryContext.repositoryFiles.length,
);

console.log(
  "Changed files:",
  fullRepositoryContext.changedFiles.length,
);

console.log(
  "Relationships:",
  fullRepositoryContext.relationships.length,
);

console.log(
  "Dependency graph nodes:",
  fullRepositoryContext.dependencyGraph.nodes.length,
);

console.log(
  "Dependency graph edges:",
  fullRepositoryContext.dependencyGraph.edges.length,
);

console.log(
  "Circular dependencies:",
  fullRepositoryContext.circularDependencies.length,
);

console.log(
  "API contracts:",
  fullRepositoryContext.apiContracts.length,
);

console.log(
  "Repository impacts:",
  fullRepositoryContext.repositoryImpacts.length,
);

console.log("========================================");

    // --------------------------------------------------
    // STEP 4 - BUILD CODE CONTEXT
    // --------------------------------------------------

    console.log("Step 4 - Building code context...");
    const readableFiles = files.filter(
  (file) => file.patch,
);
   

    // --------------------------------------------------
    // STEP 4C - BUILD REPOSITORY RELATIONSHIP CONTEXT
    // --------------------------------------------------

    console.log("Step 4C - Building repository relationship context...");

    // Files changed by the Pull Request
    const changedFileNames = new Set<string>(
  readableFiles.map((file) => file.filename),
);

    // Find files directly connected to the changed files
    const relatedFileNames = new Set<string>();

    for (const relationship of repositoryRelationships) {
      if (changedFileNames.has(relationship.from)) {
        if (
          relationship.to.includes("/") &&
          !relationship.to.startsWith("/api/")
        ) {
          relatedFileNames.add(relationship.to);
        }
      }

      if (changedFileNames.has(relationship.to)) {
        relatedFileNames.add(relationship.from);
      }
    }

    // Select changed files + directly related repository files
    // Add files discovered through impact analysis
    for (const impact of repositoryImpacts) {
      if (!changedFileNames.has(impact.file)) {
        continue;
      }

      for (const dependent of impact.directDependents) {
        relatedFileNames.add(dependent);
      }

      for (const dependent of impact.indirectDependents) {
        relatedFileNames.add(dependent);
      }
    }
    const changedImpactFiles = repositoryImpacts.filter(
      (impact) => changedFileNames.has(impact.file) && impact.impactScore > 0,
    );
    // ----------------------------------------
    // DEPENDENCY GRAPH CONTEXT
    // ----------------------------------------

    const dependencyGraphContext = `
========================================
DEPENDENCY GRAPH
========================================

NODES: ${dependencyGraph.nodes.length}
EDGES: ${dependencyGraph.edges.length}

DEPENDENCY EDGES:
${dependencyGraph.edges
  .map((edge) => `${edge.from} --[${edge.type}]--> ${edge.to}`)
  .join("\n")}

CIRCULAR DEPENDENCIES:
${
  circularDependencies.length > 0
    ? circularDependencies.map((cycle) => cycle.join(" -> ")).join("\n")
    : "None detected."
}

========================================
`;
    // --------------------------------------------------
    // STEP 4D - IMPACT-AWARE CONTEXT SELECTION
    // --------------------------------------------------

    console.log("Step 4D - Selecting impact-aware repository context...");

    const impactAwareContext =
  selectImpactAwareRepositoryFiles(
    repositoryFiles,
    changedFileNames,
    repositoryImpacts,
  );

const relevantRepositoryFiles = impactAwareContext.files;
   

    for (const file of relevantRepositoryFiles) {
      console.log(
        `Selected: ${file.path} | Priority: ${file.priority} | Reason: ${file.reason}`,
      );
    }

    console.log("Changed files:", changedFileNames.size);

    console.log("Related repository files:", relatedFileNames.size);
    console.log("Impact-analyzed changed files:", changedImpactFiles.length);

    console.log("Relevant repository files:", relevantRepositoryFiles.length);

    // Build relationship text
    const relationshipLines = repositoryRelationships
      .filter(
        (relationship) =>
          changedFileNames.has(relationship.from) ||
          changedFileNames.has(relationship.to),
      )
      .map((relationship) => {
        return [
          `TYPE: ${relationship.type}`,
          `FROM: ${relationship.from}`,
          `TO: ${relationship.to}`,
          relationship.details ? `DETAILS: ${relationship.details}` : "",
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n\n");

    // Build source code for relevant files
    const relevantRepositorySource = relevantRepositoryFiles
      .map(
        (file) => `
--------------------------------------------------
FILE: ${file.path}
--------------------------------------------------

${file.content}
`,
      )
      .join("\n");

    // Final repository context
    const repositoryContext = `
==================================================
REPOSITORY-LEVEL CONTEXT
==================================================

The following repository relationships were discovered.

Use these relationships to understand how the changed
files interact with other files.

${relationshipLines || "No relevant relationships found."}

==================================================
RELEVANT REPOSITORY SOURCE FILES
==================================================

${relevantRepositorySource || "No related repository source files found."}
`;

    console.log(
      "Repository relationship context characters:",
      repositoryContext.length,
    );
    // --------------------------------------------------
    // STEP 4D - BUILD REPOSITORY IMPACT CONTEXT
    // --------------------------------------------------

    console.log("Step 4D - Building repository impact context...");

    const impactContext =
      changedImpactFiles.length > 0
        ? changedImpactFiles
            .map((impact, index) => {
              return `
--------------------------------------------------
IMPACT ANALYSIS ${index + 1}
--------------------------------------------------

FILE: ${impact.file}

IMPACT LEVEL: ${impact.impactLevel}

IMPACT SCORE: ${impact.impactScore}

DIRECT DEPENDENTS:
${
  impact.directDependents.length > 0
    ? impact.directDependents.join("\n")
    : "None"
}

INDIRECT DEPENDENTS:
${
  impact.indirectDependents.length > 0
    ? impact.indirectDependents.join("\n")
    : "None"
}

DIRECT DEPENDENCIES:
${
  impact.directDependencies.length > 0
    ? impact.directDependencies.join("\n")
    : "None"
}

API RELATIONSHIPS:
${impact.apiDependents.length > 0 ? impact.apiDependents.join("\n") : "None"}

EXPORT DEPENDENTS:
${
  impact.exportDependents.length > 0
    ? impact.exportDependents.join("\n")
    : "None"
}

REASONS:
${
  impact.reasons.length > 0
    ? impact.reasons.join("\n")
    : "No significant impact relationships detected."
}
`;
            })
            .join("\n")
        : "No significant impact was detected for the changed files.";

    console.log("Impact context characters:", impactContext.length);

    console.log("Changed files with impact:", changedImpactFiles.length);
    // --------------------------------------------------
    // STEP 5 - GEMINI REVIEW
    // --------------------------------------------------
console.log("========================================");
console.log("FINAL CONTEXT CHECK");
console.log("========================================");

console.log(
  "Changed files being sent:",
  readableFiles.length,
);

console.log(
  "Selected repository files:",
  relevantRepositoryFiles.length,
);

console.log(
  "Repository context characters:",
  repositoryContext.length,
);



console.log("========================================");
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

\==================================================
REVIEW OBJECTIVE
\==================================================

Analyze the ACTUAL CHANGED CODE.

The review engine must evaluate the Pull Request across
five separate analysis areas.

Do not treat these as generic recommendations.

Every reported issue must be supported by the changed code.

\==================================================
1. BUG DETECTION
\==================================================

Check for:

- Incorrect logic
- Runtime errors
- Null / undefined problems
- Incorrect conditions
- Incorrect state management
- Async problems
- API contract mismatches
- Breaking behavior
- Incorrect assumptions
- Missing edge-case handling

Only report a bug when the changed code provides enough
evidence that the problem can realistically occur.

\==================================================
2. SECURITY ANALYSIS
\==================================================

Check for:

- Authentication problems
- Authorization problems
- Input validation problems
- Injection vulnerabilities
- Sensitive information exposure
- Unsafe file handling
- Unsafe API usage
- Credential or secret exposure
- Improper access control
- Security-sensitive configuration mistakes

Do not report theoretical security problems without evidence
in the changed code.

\==================================================
3. PERFORMANCE ANALYSIS
\==================================================

Check for:

- Unnecessary expensive operations
- Inefficient loops
- Excessive API calls
- Unnecessary network requests
- Memory/resource leaks
- Blocking operations
- Inefficient data processing
- Problems that could significantly affect application performance

Do not report minor theoretical optimizations.

\==================================================
4. CODE QUALITY ANALYSIS
\==================================================

Check for:

- Duplicate logic
- Difficult-to-maintain code
- Incorrect abstraction
- Dangerous complexity
- Poor error handling
- Maintainability problems
- Code that is likely to cause future defects

Do not report harmless formatting or personal style preferences.

\==================================================
5. TEST ANALYSIS
\==================================================

Check whether the Pull Request introduces realistic situations
where missing tests could allow a bug to reach production.

Focus on:

- New business logic
- Important edge cases
- Security-sensitive behavior
- API behavior
- Error handling
- Critical state changes

Do not report missing tests simply because every change does
not have a test.

\==================================================
ANALYSIS RULE
==================================================

The five analysis areas are part of the review engine.

A finding must belong to the most relevant category:

bug
security
performance
code-quality
test

If the same issue could belong to multiple categories,
choose the category that best represents the primary problem.

# FINDING COMPLETENESS RULE

Review every changed file and every meaningful changed code section.

Do not stop after finding one or two issues.

Report ALL distinct issues that are supported by concrete
evidence in the changed code.

For each changed file, actively check:
- Bugs
- Security
- Performance
- Code quality
- Tests
- Cross-file/API issues

Do not create duplicate findings for the same root cause.

Do not report speculative or purely stylistic issues.

The goal is to identify every meaningful, evidence-based issue
in the Pull Request while avoiding false positives.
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

# FINDING COMPLETENESS RULE

Review every changed file and every meaningful changed code section.

Do not stop after finding one or two issues.

Report ALL distinct issues that are supported by concrete
evidence in the changed code.

For each changed file, actively check:
- Bugs
- Security
- Performance
- Code quality
- Tests
- Cross-file/API issues

Do not create duplicate findings for the same root cause.

Do not report speculative or purely stylistic issues.

The goal is to identify every meaningful, evidence-based issue
in the Pull Request while avoiding false positives.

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

  "analysis": {
    "bugs": true,
    "security": true,
    "performance": true,
    "codeQuality": true,
    "tests": true
  },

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
REPOSITORY SOURCE CODE
==================================================

${impactAwareContext.files
  .map(
    (file) => `
==================================================
FILE: ${file.path}
PRIORITY: ${file.priority}
REASON: ${file.reason}

SOURCE CODE:
==================================================

${file.content}
`,
  )
  .join("\n")}

==================================================
REPOSITORY-LEVEL ANALYSIS
==================================================

Do NOT review the changed files in isolation.
Use the Impact Analysis to understand the potential blast
radius of each changed file.

When reviewing a changed file:

1. Determine whether it has direct dependents.
2. Determine whether it has indirect dependents.
3. Check whether the changed behavior can affect those files.
4. Check API relationships when an API route or API caller changes.
5. Check dependency relationships when shared logic changes.
6. Only report a cross-file finding when the source code
   demonstrates an actual problem.

Impact level is evidence about dependency scope, not evidence
of a bug by itself.

The repository context below contains relationships
between the changed files and other files in the project.

Use this context to identify cross-file problems.

Check for:

- Incorrect imports
- Broken dependencies
- API endpoint mismatches
- Frontend/backend contract mismatches
- Incorrect API response handling
- Missing or incorrect functions
- Incorrect exported/imported functions
- Cross-file runtime errors
- Changes that break dependent files
- Security problems involving multiple files
- Performance problems involving multiple files
- Incorrect assumptions between frontend and backend

Only report a cross-file issue when the provided repository
code gives enough evidence.

Do not invent relationships.

Do not assume two files are related simply because they
exist in the same repository.
==================================================
API CONTRACTS
==================================================

The following API contracts were statically discovered
from the repository.

Use these contracts to perform cross-file analysis.

${apiContracts
  .map(
    (contract) => `
--------------------------------------------------
ENDPOINT: ${contract.endpoint}
--------------------------------------------------

CALLERS:
${contract.callers.length > 0 ? contract.callers.join("\n") : "None discovered"}

ROUTE FILES:
${
  contract.routeFiles.length > 0
    ? contract.routeFiles.join("\n")
    : "None discovered"
}

REQUEST FIELDS:
${
  contract.requestFields.length > 0
    ? contract.requestFields.join(", ")
    : "None discovered"
}

RESPONSE FIELDS:
${
  contract.responseFields.length > 0
    ? contract.responseFields.join(", ")
    : "None discovered"
}

DETAILS:
${
  contract.details.length > 0
    ? contract.details.join("\n")
    : "No additional issues detected statically."
}
`,
  )
  .join("\n")}
  \==================================================
IMPACT ANALYSIS
\==================================================

The following impact analysis describes how the changed
files can affect other parts of the repository.

Use this information to determine whether a Pull Request
change can cause cross-file or downstream problems.

IMPORTANT:

- A high-impact file does NOT automatically contain a bug.
- Impact level describes the potential blast radius of a change.
- Do not report an issue simply because a file has high impact.
- Use impact information together with the actual source code.
- Only report a finding when the changed code provides evidence
  of a real problem.

${impactContext}
==================================================
DEPENDENCY GRAPH
==================================================

The repository dependency graph below represents
how files, APIs, and other repository components
are connected.

Use this graph to identify:

- Direct dependencies
- Indirect dependencies
- Cross-file relationships
- API dependencies
- Files affected by changes
- Potential dependency breakage
- Incorrect assumptions between connected files

Do not report an issue simply because a dependency exists.

Only report a problem when the graph and repository
source provide enough evidence that the dependency
creates a real issue.

NODES:

${dependencyGraph.nodes
  .map((node) => `${node.type.toUpperCase()}: ${node.id}`)
  .join("\n")}

EDGES:

${dependencyGraph.edges
  .map(
    (edge) =>
      `${edge.from} --[${edge.type}]--> ${edge.to}${
        edge.details ? ` (${edge.details})` : ""
      }`,
  )
  .join("\n")}

==================================================
==================================================
REPOSITORY CONTEXT
==================================================

${repositoryContext}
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
  temperature: 0,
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
    if (!review.analysis || typeof review.analysis !== "object") {
      review.analysis = {
        bugs: true,
        security: true,
        performance: true,
        codeQuality: true,
        tests: true,
      };
    } else {
      review.analysis = {
        bugs: review.analysis.bugs !== false,
        security: review.analysis.security !== false,
        performance: review.analysis.performance !== false,
        codeQuality: review.analysis.codeQuality !== false,
        tests: review.analysis.tests !== false,
      };
    }

    if (!review.summary) {
      review.summary = "The Pull Request was analyzed successfully.";
    }

    if (!review.walkthrough) {
      review.walkthrough = review.summary;
    }

    const validRiskLevels = ["low", "medium", "high", "critical"];

    if (
      typeof review.riskLevel !== "string" ||
      !validRiskLevels.includes(review.riskLevel)
    ) {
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
        const repositoryFile = repositoryFiles.find(
          (file) => file.path === finding.file,
        );

        let code: string[] = [];
        let codeStartLine = Math.max(1, finding.line - 5);

        if (repositoryFile?.content) {
          const sourceLines = repositoryFile.content.split(/\r?\n/);

          const contextBefore = 5;
          const contextAfter = 5;

          const startLine = Math.max(1, finding.line - contextBefore);

          const endLine = Math.min(
            sourceLines.length,
            finding.line + contextAfter,
          );

          code = sourceLines.slice(startLine - 1, endLine);

          codeStartLine = startLine;
        }

        verifiedFindings.push({
          ...finding,

          description: finding.problem,

          impact: finding.why_it_matters,

          // REAL SOURCE CODE FROM THE REPOSITORY
          code,

          // FIRST LINE NUMBER OF THE DISPLAYED CODE
          codeStartLine,

          // KEEP AI FIX SEPARATE
          suggested_fix: finding.suggested_fix,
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

${impactAwareContext.files
  .map(
    (file) => `
==================================================
FILE: ${file.path}
PRIORITY: ${file.priority}
REASON: ${file.reason}

SOURCE CODE:
==================================================

${file.content}
`,
  )
  .join("\n")}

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

              const verificationResults = Array.isArray(
                verificationResult?.verifiedFindings,
              )
                ? verificationResult.verifiedFindings
                : [];

              const geminiVerifiedFindings = review.findings.filter(
                (_finding, index) => {
                  const result = verificationResults.find(
                    (item: any) => item?.index === index,
                  );

                  return result?.verified === true;
                },
              );

              const geminiRejectedFindings = verificationResults.filter(
                (item: any) => item?.verified === false,
              );

              review.findings = geminiVerifiedFindings;

              console.log(
                "Gemini verified findings:",
                geminiVerifiedFindings.length,
              );

              console.log(
                "Gemini rejected findings:",
                geminiRejectedFindings.length,
              );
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
    // STEP 9 - POST VERIFIED FINDINGS TO GITHUB
    // --------------------------------------------------

    console.log("Step 9 - Posting verified findings to GitHub...");

    const githubReview = await postFindingsToGitHub(
      repository,
      prNumber,
      pullRequest.head.sha,
      review.findings,
      githubToken,
      review.summary,
    );
    console.log("GitHub review result:", githubReview);

    // --------------------------------------------------
    // STEP 10 - RETURN RESULT
    // --------------------------------------------------

    console.log("Findings:", review.findings?.length ?? 0);

    console.log("Risk:", review.riskLevel);

    console.log("========== CODE REVIEW COMPLETE ==========");

    return NextResponse.json({
      success: true,

      repository,
      dependencyGraph: {
        nodes: dependencyGraph.nodes,
        edges: dependencyGraph.edges,
        circularDependencies,
      },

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
        analysis: review.analysis,

        groups,

        verification: {
          totalAnalyzed: normalizedFindings.length,

          verified: verifiedFindings.length,

          rejected: rejectedFindings.length,
        },
      },
      githubReview,
      repositoryImpacts,
      buildValidation,
      testValidation,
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
