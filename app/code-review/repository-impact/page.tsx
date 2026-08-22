"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  AlertCircle,
  ArrowLeft,
  GitBranch,
  ShieldAlert,
} from "lucide-react";

type Severity = "critical" | "high" | "medium" | "low";

type RepositoryImpact = {
  file: string;
  directDependents: string[];
  indirectDependents: string[];
  apiDependents: string[];
  exportDependents: string[];
  impactLevel: Severity;
  impactScore: number;
  reasons: string[];
};

function impactClasses(level?: string) {
  switch (level?.toLowerCase()) {
    case "critical":
      return "border-red-500/30 bg-red-500/10 text-red-400";

    case "high":
      return "border-orange-500/30 bg-orange-500/10 text-orange-400";

    case "medium":
      return "border-yellow-500/30 bg-yellow-500/10 text-yellow-400";

    case "low":
      return "border-blue-500/30 bg-blue-500/10 text-blue-400";

    default:
      return "border-zinc-700 bg-zinc-800 text-zinc-300";
  }
}

export default function RepositoryImpactPage() {
  const router = useRouter();

  const [repositoryImpacts, setRepositoryImpacts] = useState<
    RepositoryImpact[]
  >([]);

  useEffect(() => {
    const savedData = sessionStorage.getItem(
      "repository-impact-data",
    );

    if (savedData) {
      try {
        const parsedData = JSON.parse(
          savedData,
        ) as RepositoryImpact[];

        setRepositoryImpacts(parsedData);
      } catch {
        setRepositoryImpacts([]);
      }
    }
  }, []);

  const totalDirect = repositoryImpacts.reduce(
    (total, impact) =>
      total + impact.directDependents.length,
    0,
  );

  const totalIndirect = repositoryImpacts.reduce(
    (total, impact) =>
      total + impact.indirectDependents.length,
    0,
  );

  const highImpactCount = repositoryImpacts.filter(
    (impact) =>
      impact.impactLevel === "critical" ||
      impact.impactLevel === "high",
  ).length;

  return (
    <div className="min-h-screen bg-[#090d14] text-slate-200">
      <main className="mx-auto max-w-[1900px] px-5 py-8">

        {/* HEADER */}
        <div className="mb-6 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0d121b] text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-orange-500/20 bg-orange-500/10">
              <GitBranch
                size={22}
                className="text-orange-400"
              />
            </div>

            <div>
              <h1 className="text-xl font-semibold text-white">
                Repository Impact
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Analyze how changed files affect the rest of the repository.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => router.push("/code-review")}
            className="rounded-lg border border-white/[0.08] px-4 py-2.5 text-xs font-medium text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
          >
            Back to Code Review
          </button>
        </div>

        {/* SUMMARY */}
        <div className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">

          <div className="rounded-xl border border-white/[0.08] bg-[#0d121b] p-5">
            <p className="text-xs text-slate-500">
              Changed Files
            </p>

            <p className="mt-3 text-3xl font-semibold text-white">
              {repositoryImpacts.length}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0d121b] p-5">
            <p className="text-xs text-slate-500">
              Direct Dependencies
            </p>

            <p className="mt-3 text-3xl font-semibold text-blue-300">
              {totalDirect}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0d121b] p-5">
            <p className="text-xs text-slate-500">
              Indirect Dependencies
            </p>

            <p className="mt-3 text-3xl font-semibold text-violet-300">
              {totalIndirect}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0d121b] p-5">
            <p className="text-xs text-slate-500">
              High Impact Files
            </p>

            <p className="mt-3 text-3xl font-semibold text-red-300">
              {highImpactCount}
            </p>
          </div>

        </div>

        {/* IMPACT ANALYSIS */}
        {repositoryImpacts.length === 0 ? (
          <div className="flex min-h-[500px] items-center justify-center rounded-xl border border-white/[0.08] bg-[#0d121b]">
            <div className="text-center">
              <AlertCircle
                size={36}
                className="mx-auto text-slate-600"
              />

              <p className="mt-4 text-sm text-slate-400">
                No repository impact data available.
              </p>

              <button
                type="button"
                onClick={() => router.push("/code-review")}
                className="mt-5 rounded-lg border border-orange-500/20 bg-orange-500/10 px-4 py-2 text-xs text-orange-300 transition hover:bg-orange-500/20"
              >
                Go Back
              </button>
            </div>
          </div>
        ) : (
          <section className="rounded-xl border border-white/[0.08] bg-[#0d121b]">

            {/* SECTION HEADER */}
            <div className="flex items-center gap-3 border-b border-white/[0.07] p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-orange-500/20 bg-orange-500/10">
                <ShieldAlert
                  size={19}
                  className="text-orange-400"
                />
              </div>

              <div>
                <h2 className="text-sm font-semibold text-white">
                  Impact Analysis
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Detailed dependency impact for every affected file.
                </p>
              </div>
            </div>

            {/* IMPACT CARDS */}
            <div className="grid gap-5 p-5 lg:grid-cols-2">
              {repositoryImpacts.map((impact) => (
                <div
                  key={impact.file}
                  className="rounded-xl border border-white/[0.07] bg-[#090d14] p-5"
                >
                  <div className="flex items-start justify-between gap-4">

                    <div className="min-w-0">
                      <p className="break-all font-mono text-sm font-medium text-white">
                        {impact.file}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-500">
                        <span>
                          {impact.directDependents.length} direct
                        </span>

                        <span>
                          {impact.indirectDependents.length} indirect
                        </span>

                        <span>
                          {impact.apiDependents.length} API
                        </span>

                        <span>
                          {impact.exportDependents.length} export
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-md border px-2.5 py-1 text-[10px] font-semibold ${impactClasses(
                          impact.impactLevel,
                        )}`}
                      >
                        {impact.impactLevel.toUpperCase()}
                      </span>

                      <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-semibold text-slate-300">
                        {impact.impactScore}
                      </span>
                    </div>
                  </div>

                  {/* REASONS */}
                  {impact.reasons.length > 0 && (
                    <div className="mt-5 border-t border-white/[0.06] pt-4">
                      <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                        Impact Details
                      </p>

                      <ul className="space-y-2">
                        {impact.reasons.map((reason, index) => (
                          <li
                            key={`${reason}-${index}`}
                            className="flex gap-2 text-xs leading-5 text-slate-400"
                          >
                            <span className="text-orange-400">
                              •
                            </span>

                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}