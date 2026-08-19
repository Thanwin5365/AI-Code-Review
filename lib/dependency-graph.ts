import type { RepositoryRelationship } from "@/lib/repository-relationships";

export type DependencyNodeType = "file" | "api" | "external";

export type DependencyNode = {
  id: string;
  type: DependencyNodeType;
};

export type DependencyEdgeType = "import" | "api-call" | "api-route" | "export";

export type DependencyEdge = {
  from: string;
  to: string;
  type: DependencyEdgeType;
  details?: string;
};

export type DependencyGraph = {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
};

/**
 * Build a dependency graph from repository relationships.
 */
export function buildDependencyGraph(
  relationships: RepositoryRelationship[],
): DependencyGraph {
  console.log("========================================");

  console.log("DEPENDENCY GRAPH BUILDER");

  console.log("========================================");

  console.log("Relationships received:", relationships.length);

  const nodes = new Map<string, DependencyNode>();

  const edges: DependencyEdge[] = [];

  // --------------------------------------------------
  // STEP 1 - CREATE NODES AND EDGES
  // --------------------------------------------------

  for (const relationship of relationships) {
    const from = relationship.from;
    const to = relationship.to;

    if (!from || !to) {
      continue;
    }

    // ----------------------------------------------
    // FROM NODE
    // ----------------------------------------------

    if (!nodes.has(from)) {
      nodes.set(from, {
        id: from,
        type: getNodeType(from),
      });
    }

    // ----------------------------------------------
    // TO NODE
    // ----------------------------------------------

    if (!nodes.has(to)) {
      nodes.set(to, {
        id: to,
        type: getNodeType(to),
      });
    }

    // ----------------------------------------------
    // EDGE
    // ----------------------------------------------

    const edge: DependencyEdge = {
      from,
      to,
      type: relationship.type as DependencyEdgeType,
      ...(relationship.details
        ? {
            details: relationship.details,
          }
        : {}),
    };

    edges.push(edge);
  }

  const graph: DependencyGraph = {
    nodes: [...nodes.values()],
    edges,
  };

  console.log("Dependency graph nodes:", graph.nodes.length);

  console.log("Dependency graph edges:", graph.edges.length);

  console.log("Node types:", getNodeTypeCounts(graph.nodes));

  console.log("Edge types:", getEdgeTypeCounts(graph.edges));

  console.log("========================================");

  return graph;
}
/**
 * Find direct dependencies of a node.
 */
export function findDirectDependencies(
  graph: DependencyGraph,
  nodeId: string,
): string[] {
  const dependencies = new Set<string>();

  for (const edge of graph.edges) {
    if (edge.from === nodeId) {
      dependencies.add(edge.to);
    }
  }

  return [...dependencies];
}

/**
 * Find direct dependents of a node.
 */
export function findDirectDependents(
  graph: DependencyGraph,
  nodeId: string,
): string[] {
  const dependents = new Set<string>();

  for (const edge of graph.edges) {
    if (edge.to === nodeId) {
      dependents.add(edge.from);
    }
  }

  return [...dependents];
}

/**
 * Find all dependency paths starting from a node.
 */
export function findDependencyPaths(
  graph: DependencyGraph,
  nodeId: string,
): string[][] {
  const paths: string[][] = [];

  function traverse(current: string, path: string[]): void {
    const dependencies = findDirectDependencies(graph, current);

    if (dependencies.length === 0) {
      if (path.length > 1) {
        paths.push([...path]);
      }

      return;
    }

    for (const dependency of dependencies) {
      // Prevent circular dependencies.
      if (path.includes(dependency)) {
        continue;
      }

      traverse(dependency, [...path, dependency]);
    }
  }

  traverse(nodeId, [nodeId]);

  return paths;
}

/**
 * Detect circular dependencies in the repository graph.
 */
/**
 * Detect circular dependencies in the repository graph.
 *
 * Example:
 *
 * A -> B
 * B -> C
 * C -> A
 *
 * Result:
 *
 * [
 *   ["A", "B", "C", "A"]
 * ]
 */
export function findCircularDependencies(
  graph: DependencyGraph,
): string[][] {
  const cycles: string[][] = [];

  function normalizeCycle(
    cycle: string[],
  ): string {
    const nodes = cycle.slice(0, -1);

    const rotations: string[][] = [];

    for (let i = 0; i < nodes.length; i++) {
      rotations.push([
        ...nodes.slice(i),
        ...nodes.slice(0, i),
      ]);
    }

    return rotations
      .map((rotation) =>
        rotation.join("->"),
      )
      .sort()[0];
  }

  function dfs(
    current: string,
    path: string[],
    pathSet: Set<string>,
  ): void {
    if (pathSet.has(current)) {
      const cycleStart =
        path.indexOf(current);

      if (cycleStart === -1) {
        return;
      }

      const cycle = [
        ...path.slice(cycleStart),
        current,
      ];

      const normalized =
        normalizeCycle(cycle);

      const exists = cycles.some(
        (existing) =>
          normalizeCycle(existing) ===
          normalized,
      );

      if (!exists) {
        cycles.push(cycle);
      }

      return;
    }

    const nextPath = [
      ...path,
      current,
    ];

    const nextPathSet =
      new Set(pathSet);

    nextPathSet.add(current);

    const dependencies =
      findDirectDependencies(
        graph,
        current,
      );

    for (const dependency of dependencies) {
      dfs(
        dependency,
        nextPath,
        nextPathSet,
      );
    }
  }

  for (const node of graph.nodes) {
    dfs(
      node.id,
      [],
      new Set<string>(),
    );
  }

  console.log(
    "Circular dependencies:",
    cycles.length,
  );

  for (const cycle of cycles) {
    console.log(
      "  Cycle:",
      cycle.join(" -> "),
    );
  }

  return cycles;
}
/**
 * Determine the type of a graph node.
 */
function getNodeType(value: string): DependencyNodeType {
  if (value.startsWith("/api/")) {
    return "api";
  }

  if (value.startsWith("@") || value.includes("node_modules")) {
    return "external";
  }

  return "file";
}

/**
 * Count nodes by type.
 */
function getNodeTypeCounts(nodes: DependencyNode[]) {
  const counts = {
    file: 0,
    api: 0,
    external: 0,
  };

  for (const node of nodes) {
    counts[node.type]++;
  }

  return counts;
}

/**
 * Count edges by relationship type.
 */
function getEdgeTypeCounts(edges: DependencyEdge[]) {
  const counts = {
    import: 0,
    "api-call": 0,
    "api-route": 0,
    export: 0,
  };

  for (const edge of edges) {
    if (edge.type in counts) {
      counts[edge.type as keyof typeof counts]++;
    }
  }

  return counts;
}
