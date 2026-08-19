export type RepositoryFile = {
  path: string;
  sha: string;
  size: number;
  content: string;
};

type GitHubTreeItem = {
  path: string;
  mode: string;
  type: "blob" | "tree";
  sha: string;
  size?: number;
};

type GitHubTreeResponse = {
  sha: string;
  tree: GitHubTreeItem[];
  truncated: boolean;
};

type GitHubBlobResponse = {
  sha: string;
  node_id: string;
  size: number;
  url: string;
  content: string;
  encoding: string;
};

const SOURCE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
  ".java",
  ".go",
  ".rs",
  ".php",
  ".cs",
  ".cpp",
  ".c",
  ".h",
  ".hpp",
];

const IGNORED_DIRECTORIES = [
  "node_modules/",
  ".git/",
  ".next/",
  "dist/",
  "build/",
  "coverage/",
  "out/",
  ".turbo/",
  ".cache/",
];

function isSourceFile(path: string): boolean {
  const lowerPath = path.toLowerCase();

  if (
    IGNORED_DIRECTORIES.some((directory) =>
      lowerPath.startsWith(directory.toLowerCase()),
    )
  ) {
    return false;
  }

  return SOURCE_EXTENSIONS.some((extension) =>
    lowerPath.endsWith(extension),
  );
}

function decodeGitHubContent(
  content: string,
  encoding: string,
): string {
  if (encoding !== "base64") {
    return content;
  }

  return Buffer.from(
    content.replace(/\n/g, ""),
    "base64",
  ).toString("utf-8");
}

async function githubFetch<T>(
  url: string,
  githubToken: string,
): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${githubToken}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text();

    throw new Error(
      `GitHub API request failed (${response.status}): ${errorText}`,
    );
  }

  return (await response.json()) as T;
}

async function getRepositoryTree(
  repository: string,
  branch: string,
  githubToken: string,
): Promise<GitHubTreeResponse> {
  const url =
    `https://api.github.com/repos/${repository}/git/trees/` +
    `${encodeURIComponent(branch)}?recursive=1`;

  return githubFetch<GitHubTreeResponse>(
    url,
    githubToken,
  );
}

async function getFileContent(
  repository: string,
  sha: string,
  githubToken: string,
): Promise<string> {
  const url =
    `https://api.github.com/repos/${repository}/git/blobs/${sha}`;

  const blob = await githubFetch<GitHubBlobResponse>(
    url,
    githubToken,
  );

  return decodeGitHubContent(
    blob.content,
    blob.encoding,
  );
}

/**
 * Scans the GitHub repository and loads source files.
 */
export async function scanRepository(
  repository: string,
  branch: string,
  githubToken: string,
): Promise<RepositoryFile[]> {
  console.log("========================================");
  console.log("REPOSITORY SCANNER");
  console.log("========================================");

  console.log("Repository:", repository);
  console.log("Branch:", branch);

  console.log("Fetching repository tree...");

  const treeResponse = await getRepositoryTree(
    repository,
    branch,
    githubToken,
  );

  console.log(
    "Repository tree entries:",
    treeResponse.tree.length,
  );

  if (treeResponse.truncated) {
    console.warn(
      "WARNING: GitHub repository tree was truncated.",
    );
  }

  const sourceFiles = treeResponse.tree.filter(
    (item) =>
      item.type === "blob" &&
      isSourceFile(item.path),
  );

  console.log(
    "Source files discovered:",
    sourceFiles.length,
  );

  const repositoryFiles: RepositoryFile[] = [];

  for (const file of sourceFiles) {
    try {
      console.log("Reading:", file.path);

      const content = await getFileContent(
        repository,
        file.sha,
        githubToken,
      );

      repositoryFiles.push({
        path: file.path,
        sha: file.sha,
        size: file.size || content.length,
        content,
      });
    } catch (error) {
      console.error(
        `Failed to read ${file.path}:`,
        error,
      );
    }
}

  console.log(
    "Repository files successfully loaded:",
    repositoryFiles.length,
  );

  console.log("========================================");

  return repositoryFiles;
}