"use client";

import { useEffect } from "react";

import {
  X,
  GitBranch,
  Network,
  RotateCcw,
} from "lucide-react";

import DependencyGraph from "./DependencyGraph";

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

type DependencyGraphModalProps = {
  graph: DependencyGraphData;
  open: boolean;
  onClose: () => void;
};

export default function DependencyGraphModal({
  graph,
  open,
  onClose,
}: DependencyGraphModalProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    if (open) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }

    return () => {
      document.removeEventListener(
        "keydown",
        handleKeyDown,
      );

      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex h-[92vh] w-full max-w-[1600px] flex-col overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0b1017] shadow-2xl">

        {/* HEADER */}
        <div className="flex shrink-0 items-start justify-between border-b border-white/[0.08] px-6 py-5">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">
              <GitBranch size={22} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-white">
                Dependency Graph
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Explore repository dependency relationships
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
            aria-label="Close dependency graph"
          >
            <X size={22} />
          </button>
        </div>

        {/* GRAPH STATISTICS */}
        <div className="grid shrink-0 grid-cols-3 border-b border-white/[0.08]">
          <div className="border-r border-white/[0.08] px-6 py-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500">
              <Network size={14} />
              Nodes
            </div>

            <p className="mt-2 text-2xl font-semibold text-white">
              {graph.nodes.length}
            </p>
          </div>

          <div className="border-r border-white/[0.08] px-6 py-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500">
              <GitBranch size={14} />
              Edges
            </div>

            <p className="mt-2 text-2xl font-semibold text-white">
              {graph.edges.length}
            </p>
          </div>

          <div className="px-6 py-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500">
              <RotateCcw size={14} />
              Relationships
            </div>

            <p className="mt-2 text-2xl font-semibold text-emerald-400">
              {graph.edges.length}
            </p>
          </div>
        </div>

        {/* REAL INTERACTIVE GRAPH */}
        <div className="min-h-0 flex-1 p-5">
          <DependencyGraph
            graph={graph}
            isFullscreen={true}
            className="h-full w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#080c12]"
          />
        </div>
      </div>
    </div>
  );
}