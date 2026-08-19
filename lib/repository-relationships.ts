import type { RepositoryFile } from "@/lib/repository-scanner";

export type RepositoryRelationshipType =
  | "import"
  | "api-call"
  | "api-route"
  | "export";

export type RepositoryRelationship = {
  from: string;
  to: string;
  type: RepositoryRelationshipType;
  details: string;
};

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^\/+/, "");
}

function resolveImport(
  currentFile: string,
  importPath: string,
  files: RepositoryFile[],
): string | null {
  let requestedPath = "";

  // @/ imports
  if (importPath.startsWith("@/")) {
    requestedPath = importPath.replace(/^@\//, "");
  }

  // Relative imports
  else if (importPath.startsWith(".")) {
    const currentDirectory = currentFile
      .split("/")
      .slice(0, -1)
      .join("/");

    const parts = [
      ...currentDirectory.split("/"),
      ...importPath.split("/"),
    ];

    const resolved: string[] = [];

    for (const part of parts) {
      if (!part || part === ".") {
        continue;
      }

      if (part === "..") {
        resolved.pop();
      } else {
        resolved.push(part);
      }
    }

    requestedPath = resolved.join("/");
  } else {
    return null;
  }

  const possiblePaths = [
    requestedPath,
    `${requestedPath}.ts`,
    `${requestedPath}.tsx`,
    `${requestedPath}.js`,
    `${requestedPath}.jsx`,
    `${requestedPath}/index.ts`,
    `${requestedPath}/index.tsx`,
    `${requestedPath}/index.js`,
    `${requestedPath}/index.jsx`,
  ];

  for (const possiblePath of possiblePaths) {
    const normalized = normalizePath(possiblePath);

    const found = files.find(
      (file) => normalizePath(file.path) === normalized,
    );

    if (found) {
      return found.path;
    }
  }

  return null;
}

function findImports(
  file: RepositoryFile,
  files: RepositoryFile[],
): RepositoryRelationship[] {
  const relationships: RepositoryRelationship[] = [];

  const importRegex =
    /import\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;

  let match: RegExpExecArray | null;

  while ((match = importRegex.exec(file.content)) !== null) {
    const importPath = match[1];

    const target = resolveImport(
      file.path,
      importPath,
      files,
    );

    if (!target) {
      continue;
    }

    relationships.push({
      from: file.path,
      to: target,
      type: "import",
      details: `Imports from ${importPath}`,
    });
  }

  return relationships;
}

function findApiCalls(
  file: RepositoryFile,
): RepositoryRelationship[] {
  const relationships: RepositoryRelationship[] = [];

  const apiRegex =
    /(?:fetch|axios\.(?:get|post|put|patch|delete))\s*\(\s*[`"']([^`"']+)[`"']/g;

  let match: RegExpExecArray | null;

  while ((match = apiRegex.exec(file.content)) !== null) {
    const endpoint = match[1];

    if (!endpoint.startsWith("/api/")) {
      continue;
    }

    relationships.push({
      from: file.path,
      to: endpoint,
      type: "api-call",
      details: `Calls ${endpoint}`,
    });
  }

  return relationships;
}

function findApiRoute(
  file: RepositoryFile,
): RepositoryRelationship[] {
  const normalized = normalizePath(file.path);

  const match = normalized.match(
    /^app(\/.*)\/route\.(ts|tsx|js|jsx)$/,
  );

  if (!match) {
    return [];
  }

  const routePath = match[1];

  const endpoint = `/api${routePath}`;

  return [
    {
      from: file.path,
      to: endpoint,
      type: "api-route",
      details: `Defines API endpoint ${endpoint}`,
    },
  ];
}

function findExports(
  file: RepositoryFile,
): RepositoryRelationship[] {
  const relationships: RepositoryRelationship[] = [];

  const functionRegex =
    /export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g;

  let match: RegExpExecArray | null;

  while ((match = functionRegex.exec(file.content)) !== null) {
    relationships.push({
      from: file.path,
      to: match[1],
      type: "export",
      details: `Exports function ${match[1]}`,
    });
  }

  const variableRegex =
    /export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g;

  while ((match = variableRegex.exec(file.content)) !== null) {
    relationships.push({
      from: file.path,
      to: match[1],
      type: "export",
      details: `Exports ${match[1]}`,
    });
  }

  return relationships;
}

export function analyzeRepositoryRelationships(
  files: RepositoryFile[],
): RepositoryRelationship[] {
  console.log("========================================");
  console.log("RELATIONSHIP ANALYZER");
  console.log("========================================");

  console.log(
    "Analyzing repository files:",
    files.length,
  );

  const relationships: RepositoryRelationship[] = [];

  for (const file of files) {
    relationships.push(
      ...findImports(file, files),
    );

    relationships.push(
      ...findApiCalls(file),
    );

    relationships.push(
      ...findApiRoute(file),
    );

    relationships.push(
      ...findExports(file),
    );
  }

  const importCount = relationships.filter(
    (relationship) =>
      relationship.type === "import",
  ).length;

  const apiCallCount = relationships.filter(
    (relationship) =>
      relationship.type === "api-call",
  ).length;

  const apiRouteCount = relationships.filter(
    (relationship) =>
      relationship.type === "api-route",
  ).length;

  const exportCount = relationships.filter(
    (relationship) =>
      relationship.type === "export",
  ).length;

  console.log(
    "Relationships discovered:",
    relationships.length,
  );

  console.log("Relationship counts:", {
    imports: importCount,
    apiCalls: apiCallCount,
    apiRoutes: apiRouteCount,
    exports: exportCount,
  });

  console.log("========================================");

  return relationships;
}