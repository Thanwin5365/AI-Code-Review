"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  FolderOpen,
  GitBranch,
  TestTube2,
} from "lucide-react";

import DependencyGraphPreview from "./DependencyGraphPreview";
import DependencyGraphModal from "./DependencyGraphModal";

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

type RepositoryImpact = {
  file: string;
  impactLevel: "low" | "medium" | "high" | "critical";
  impactScore: number;
  directDependents: string[];
  indirectDependents: string[];
  directDependencies: string[];
  apiDependents: string[];
  exportDependents: string[];
  reasons: string[];
};

type BuildValidation = {
  status: "passed" | "failed" | "skipped";
  command: string;
  durationMs: number;
  output: string;
  error?: string;
};

type TestValidation = {
  status: "passed" | "failed" | "skipped";
  command: string;
  durationMs: number;
  output: string;
  error?: string;
  testScript?: string;
};

type ReviewDashboardCardsProps = {
  dependencyGraph?: DependencyGraphData | null;
  repositoryImpacts?: RepositoryImpact[];
  buildValidation?: BuildValidation | null;
  testValidation?: TestValidation | null;
  reviewedFilesCount?: number;
};

function validationBadge(status?: "passed" | "failed" | "skipped") {
  if (status === "passed") {
    return { label: "Passed", className: "text-green-400" };
  }
  if (status === "failed") {
    return { label: "Failed", className: "text-red-400" };
  }
  if (status === "skipped") {
    return { label: "Skipped", className: "text-zinc-400" };
  }
  return { label: "—", className: "text-zinc-500" };
}

export default function ReviewDashboardCards({
  dependencyGraph,
  repositoryImpacts,
  buildValidation,
  testValidation,
  reviewedFilesCount,
}: ReviewDashboardCardsProps) {
  const [graphOpen, setGraphOpen] = useState(false);

  const graph: DependencyGraphData = dependencyGraph ?? {
    nodes: [],
    edges: [],
    circularDependencies: [],
  };

  const impacts = repositoryImpacts ?? [];

  const buildBadge = validationBadge(buildValidation?.status);
  const testBadge = validationBadge(testValidation?.status);

  return (
    <>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* ALL REVIEWED FILES */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 transition hover:border-cyan-500/40">
          <div className="flex items-start justify-between">
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                <FolderOpen size={24} />
              </div>

              <h2 className="text-lg font-semibold text-white">
                All Reviewed Files
              </h2>

              <p className="mt-2 text-sm text-zinc-400">
                View all files analyzed during this review.
              </p>
            </div>

            <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-sm text-cyan-300">
              {reviewedFilesCount ?? 0}
            </span>
          </div>

          <div className="mt-6 flex items-center justify-between">
            <span className="text-sm text-zinc-500">
              Files reviewed
            </span>

            <Link
              href="/code-review/reviewed-files"
              className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-zinc-200"
            >
              Open
            </Link>
          </div>
        </div>

        {/* REPOSITORY IMPACT */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 transition hover:border-orange-500/40">
          <div className="flex items-start justify-between">
            <div>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400">
                <GitBranch size={24} />
              </div>

              <h2 className="text-lg font-semibold text-white">
                Repository Impact
              </h2>

              <p className="mt-2 text-sm text-zinc-400">
                Analyze how changes affect connected files.
              </p>
            </div>

            <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-sm text-orange-300">
              {impacts.length} Files
            </span>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              disabled
              title="Coming in Step 2"
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-500 transition cursor-not-allowed opacity-60"
            >
              Show
            </button>
          </div>
        </div>
      </div>

      {/* VALIDATION */}
      <div className="mt-5 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6">
        <h2 className="mb-5 text-lg font-semibold text-white">
          Validation
        </h2>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-green-500/10 p-2 text-green-400">
                <CheckCircle2 size={22} />
              </div>

              <div>
                <p className="font-medium text-white">
                  Build Validation
                </p>

                <p className="text-sm text-zinc-500">
                  {buildValidation?.command || "Production build status"}
                </p>
              </div>
            </div>

            <p className={`mt-5 text-2xl font-semibold ${buildBadge.className}`}>
              {buildBadge.label}
            </p>

            {buildValidation?.durationMs !== undefined && (
              <p className="mt-1 text-xs text-zinc-600">
                {(buildValidation.durationMs / 1000).toFixed(1)}s
              </p>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
                <TestTube2 size={22} />
              </div>

              <div>
                <p className="font-medium text-white">
                  Test Validation
                </p>

                <p className="text-sm text-zinc-500">
                  {testValidation?.testScript || testValidation?.command || "Automated test results"}
                </p>
              </div>
            </div>

            <p className={`mt-5 text-2xl font-semibold ${testBadge.className}`}>
              {testBadge.label}
            </p>

            {testValidation?.durationMs !== undefined && (
              <p className="mt-1 text-xs text-zinc-600">
                {(testValidation.durationMs / 1000).toFixed(1)}s
              </p>
            )}
          </div>
        </div>
      </div>

      {/* DEPENDENCY GRAPH */}
      <div className="mt-5">
        <DependencyGraphPreview
          graph={graph}
          onShowGraph={() => setGraphOpen(true)}
        />
      </div>

      {/* FULL REAL DEPENDENCY GRAPH */}
      <DependencyGraphModal
        graph={graph}
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
      />
    </>
  );
}