"use client";

import {
  GitBranch,
  Network,
  RotateCcw,
  Expand,
  ArrowDown,
} from "lucide-react";

type DependencyGraphData = {
  nodes: {
    id: string;
    type: string;
  }[];

  edges: {
    from: string;
    to: string;
    type: string;
    details?: string;
  }[];

  circularDependencies: string[][];
};

type DependencyGraphPreviewProps = {
  graph: DependencyGraphData;
  onShowGraph: () => void;
};

export default function DependencyGraphPreview({
  graph,
  onShowGraph,
}: DependencyGraphPreviewProps) {
  const relationshipCount = graph.edges.length;

  // Show only first 8 relationships on dashboard
  const visibleRelationships = graph.edges.slice(0, 8);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#11151d]">
      {/* HEADER */}
      <div className="border-b border-white/[0.06] px-5 py-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">
            <GitBranch size={21} />
          </div>

          <div>
            <h3 className="font-semibold text-white">
              Dependency Graph
            </h3>

            <p className="mt-1 text-sm text-slate-400">
              Repository dependency relationships
            </p>
          </div>
        </div>
      </div>

      {/* STATISTICS */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.06] md:grid-cols-3 md:divide-x md:divide-y-0">
        {/* NODES */}
        <div className="px-5 py-4">
          <div className="flex items-center gap-2 text-slate-500">
            <Network size={14} />

            <span className="text-xs uppercase tracking-wide">
              Nodes
            </span>
          </div>

          <p className="mt-2 text-2xl font-semibold text-white">
            {graph.nodes.length}
          </p>
        </div>

        {/* EDGES */}
        <div className="px-5 py-4">
          <div className="flex items-center gap-2 text-slate-500">
            <GitBranch size={14} />

            <span className="text-xs uppercase tracking-wide">
              Edges
            </span>
          </div>

          <p className="mt-2 text-2xl font-semibold text-white">
            {graph.edges.length}
          </p>
        </div>

        {/* RELATIONSHIPS */}
        <div className="px-5 py-4">
          <div className="flex items-center gap-2 text-slate-500">
            <RotateCcw size={14} />

            <span className="text-xs uppercase tracking-wide">
              Relationships
            </span>
          </div>

          <p className="mt-2 text-2xl font-semibold text-emerald-400">
            {relationshipCount}
          </p>
        </div>
      </div>

      {/* RELATIONSHIPS */}
      <div className="p-5">
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Relationships
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {relationshipCount} dependency relationships found
          </p>
        </div>

        {visibleRelationships.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#0b1017] px-5 py-10 text-center">
            <GitBranch
              size={24}
              className="mx-auto mb-3 text-slate-600"
            />

            <p className="text-sm text-slate-400">
              No dependency relationships found
            </p>
          </div>
        ) : (
          <div className="max-h-[430px] space-y-3 overflow-y-auto pr-1">
            {visibleRelationships.map((edge, index) => (
              <div
                key={`${edge.from}-${edge.to}-${index}`}
                className="rounded-xl border border-white/[0.06] bg-[#0b1017] p-4"
              >
                {/* FROM */}
                <p className="truncate font-mono text-xs text-slate-200">
                  {edge.from}
                </p>

                {/* RELATIONSHIP */}
                <div className="my-3 flex items-center gap-3">
                  <div className="h-px flex-1 bg-white/[0.08]" />

                  <div className="flex items-center gap-1.5">
                    <ArrowDown size={12} className="text-violet-400" />

                    <span className="rounded-md border border-violet-400/20 bg-violet-500/10 px-2 py-1 text-[9px] font-medium uppercase tracking-wide text-violet-300">
                      {edge.type}
                    </span>
                  </div>

                  <div className="h-px flex-1 bg-white/[0.08]" />
                </div>

                {/* TO */}
                <p className="truncate font-mono text-xs text-slate-400">
                  {edge.to}
                </p>

                {edge.details && (
                  <p className="mt-3 text-xs text-slate-500">
                    {edge.details}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* MORE RELATIONSHIPS MESSAGE */}
        {graph.edges.length > visibleRelationships.length && (
          <p className="mt-4 text-center text-xs text-slate-500">
            Showing {visibleRelationships.length} of{" "}
            {graph.edges.length} relationships
          </p>
        )}

        {/* SHOW GRAPH */}
        <button
          type="button"
          onClick={onShowGraph}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/20 bg-violet-500/10 px-4 py-3 text-sm font-medium text-violet-300 transition hover:bg-violet-500/20 hover:text-violet-200"
        >
          <Expand size={17} />

          Show Graph
        </button>
      </div>
    </div>
  );
}