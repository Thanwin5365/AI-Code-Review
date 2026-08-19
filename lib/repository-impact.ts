import type { RepositoryFile } from "@/lib/repository-scanner";

import type { RepositoryRelationship } from "@/lib/repository-relationships";

import {
  buildDependencyGraph,
  findDependencyPaths,
  findCircularDependencies,
} from "@/lib/dependency-graph";


export type ImpactLevel = "low" | "medium" | "high" | "critical";

export type RepositoryImpact = {
  file: string;

  impactLevel: ImpactLevel;

  impactScore: number;

  directDependents: string[];

  indirectDependents: string[];

  directDependencies: string[];

  apiDependents: string[];

  exportDependents: string[];

  reasons: string[];
};

function calculateImpactLevel(score: number): ImpactLevel {
  if (score >= 80) {
    return "critical";
  }

  if (score >= 60) {
    return "high";
  }

  if (score >= 30) {
    return "medium";
  }

  return "low";
}

/**
 * Find files that directly depend on the target file.
 */
function findDirectDependents(
  file: string,
  relationships: RepositoryRelationship[],
): string[] {
  const dependents = new Set<string>();

  for (const relationship of relationships) {
    if (relationship.type === "import" && relationship.to === file) {
      dependents.add(relationship.from);
    }
  }

  return [...dependents];
}

/**
 * Find files directly imported by the target file.
 */
function findDirectDependencies(
  file: string,
  relationships: RepositoryRelationship[],
): string[] {
  const dependencies = new Set<string>();

  for (const relationship of relationships) {
    if (relationship.type === "import" && relationship.from === file) {
      dependencies.add(relationship.to);
    }
  }

  return [...dependencies];
}

/**
 * Find files that depend on the target file
 * through more than one relationship level.
 */
function findIndirectDependents(
  file: string,
  relationships: RepositoryRelationship[],
): string[] {
  const direct = new Set(findDirectDependents(file, relationships));

  const indirect = new Set<string>();

  for (const relationship of relationships) {
    if (relationship.type !== "import") {
      continue;
    }

    if (direct.has(relationship.to) && relationship.from !== file) {
      indirect.add(relationship.from);
    }
  }

  return [...indirect].filter((item) => !direct.has(item));
}

/**
 * Find API-related dependents.
 */
function findApiDependents(
  file: string,
  relationships: RepositoryRelationship[],
): string[] {
  const dependents = new Set<string>();

  for (const relationship of relationships) {
    if (relationship.type === "api-call" && relationship.from === file) {
      dependents.add(relationship.to);
    }

    if (relationship.type === "api-route" && relationship.from === file) {
      dependents.add(relationship.to);
    }
  }

  return [...dependents];
}

/**
 * Find files that consume exports
 * from the target file.
 */
function findExportDependents(
  file: string,
  relationships: RepositoryRelationship[],
): string[] {
  const dependents = new Set<string>();

  const exportedSymbols = new Set(
    relationships
      .filter(
        (relationship) =>
          relationship.type === "export" && relationship.from === file,
      )
      .map((relationship) => relationship.to),
  );

  if (exportedSymbols.size === 0) {
    return [];
  }

  for (const relationship of relationships) {
    if (relationship.type !== "import") {
      continue;
    }

    if (relationship.from === file) {
      continue;
    }

    /*
     * Import relationships currently store
     * file-level information.
     *
     * Therefore an import relationship is
     * considered an export dependency when
     * another file imports this module.
     */
    if (relationship.to === file && exportedSymbols.size > 0) {
      dependents.add(relationship.from);
    }
  }

  return [...dependents];
}

/**
 * Calculate impact for one repository file.
 */
function calculateFileImpact(
  file: string,
  graph: ReturnType<typeof buildDependencyGraph>,
  relationships: RepositoryRelationship[],
  circularDependencies: string[][],
): RepositoryImpact {
  const directDependents = findDirectDependents(file, relationships);

  const directDependencies = findDirectDependencies(file, relationships);

  const dependencyPaths = findDependencyPaths(graph, file);
  const fileCircularDependencies = circularDependencies.filter((cycle) =>
    cycle.includes(file),
  );

  const indirectDependents = new Set<string>();

  for (const path of dependencyPaths) {
    for (const node of path.slice(1)) {
      if (!directDependents.includes(node)) {
        indirectDependents.add(node);
      }
    }
  }

  const indirectDependentList = [...indirectDependents];

  const apiDependents = findApiDependents(file, relationships);

  const exportDependents = findExportDependents(file, relationships);

  let score = 0;

  const reasons: string[] = [];
  if (fileCircularDependencies.length > 0) {
    score += 25;

    reasons.push(
      `${fileCircularDependencies.length} circular dependency cycle(s) detected.`,
    );
  }

  if (directDependents.length > 0) {
    score += directDependents.length * 20;

    reasons.push(`${directDependents.length} direct dependent file(s).`);
  }

  if (indirectDependentList.length > 0) {
    score += indirectDependentList.length * 10;

    reasons.push(`${indirectDependentList.length} indirect dependent file(s).`);
  }

  if (directDependencies.length > 0) {
    score += Math.min(directDependencies.length * 5, 20);

    reasons.push(`${directDependencies.length} direct dependency file(s).`);
  }

  if (apiDependents.length > 0) {
    score += apiDependents.length * 15;

    reasons.push(`${apiDependents.length} API relationship(s).`);
  }

  if (exportDependents.length > 0) {
    score += exportDependents.length * 10;

    reasons.push(`${exportDependents.length} export dependent file(s).`);
  }

  /*
   * Cap the score at 100.
   */
  score = Math.min(score, 100);

  return {
    file,

    impactLevel: calculateImpactLevel(score),

    impactScore: score,

    directDependents,

    indirectDependents: indirectDependentList,

    directDependencies,

    apiDependents,

    exportDependents,

    reasons,
  };
}

/**
 * Analyze repository-wide impact.
 */
export function analyzeRepositoryImpact(
  files: RepositoryFile[],
  relationships: RepositoryRelationship[],
): RepositoryImpact[] {
  console.log("========================================");

  console.log("IMPACT ANALYZER");

  console.log("========================================");

  console.log("Analyzing repository files:", files.length);

  console.log("Analyzing relationships:", relationships.length);
  const dependencyGraph =
  buildDependencyGraph(
    relationships,
  );

const circularDependencies =
  findCircularDependencies(
    dependencyGraph,
  );

console.log(
  "Circular dependency cycles:",
  circularDependencies.length,
);

for (const cycle of circularDependencies) {
  console.log(
    "Circular dependency:",
    cycle.join(" -> "),
  );
}
  for (const cycle of circularDependencies) {
    console.log("Circular dependency:", cycle.join(" -> "));
  }

  console.log(
    "Impact analyzer using dependency graph:",
    dependencyGraph.nodes.length,
    "nodes",
    dependencyGraph.edges.length,
    "edges",
  );

  const impacts: RepositoryImpact[] = [];

  for (const file of files) {
    const impact = calculateFileImpact(
      file.path,
      dependencyGraph,
      relationships,
      circularDependencies,
    );

    impacts.push(impact);
  }

  impacts.sort((a, b) => b.impactScore - a.impactScore);

  console.log("Impact analysis completed.");

  console.log("Files analyzed:", impacts.length);

  for (const impact of impacts) {
    if (impact.impactScore <= 0) {
      continue;
    }

    console.log(`Impact: ${impact.file}`);

    console.log("  Level:", impact.impactLevel);

    console.log("  Score:", impact.impactScore);

    console.log("  Direct dependents:", impact.directDependents);

    console.log("  Indirect dependents:", impact.indirectDependents);
  }

  console.log("========================================");

  return impacts;
}
