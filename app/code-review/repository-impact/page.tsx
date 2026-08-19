"use client";

import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  GitBranch,
  AlertTriangle,
  FolderTree,
  Network,
  FileCode2,
  Search,
  ChevronRight,
} from "lucide-react";
import { useMemo, useState } from "react";

type ImpactLevel = "critical" | "high" | "medium" | "low";

type RepositoryImpact = {
  file: string;
  directDependents: number;
  indirectDependents: number;
  apiRelationships: number;
  exportDependents: number;
  impactLevel: ImpactLevel;
  impactScore: number;
  reasons: string[];
};

const repositoryImpacts: RepositoryImpact[] = [
  {
    file: "app/api/assistant/route.ts",
    directDependents: 4,
    indirectDependents: 12,
    apiRelationships: 1,
    exportDependents: 0,
    impactLevel: "critical",
    impactScore: 100,
    reasons: [
      "12 indirect dependent files are affected.",
      "4 direct dependency relationships detected.",
      "1 API relationship detected.",
    ],
  },
  {
    file: "app/api/document-ai/route.ts",
    directDependents: 7,
    indirectDependents: 24,
    apiRelationships: 1,
    exportDependents: 0,
    impactLevel: "critical",
    impactScore: 100,
    reasons: [
      "24 indirect dependent files are affected.",
      "7 direct dependency relationships detected.",
      "1 API relationship detected.",
    ],
  },
  {
    file: "app/api/resume-ai/route.ts",
    directDependents: 1,
    indirectDependents: 8,
    apiRelationships: 1,
    exportDependents: 0,
    impactLevel: "critical",
    impactScore: 100,
    reasons: [
      "8 indirect dependent files are affected.",
      "1 direct dependency relationship detected.",
      "1 API relationship detected.",
    ],
  },
  {
    file: "lib/document/extract/index.ts",
    directDependents: 1,
    indirectDependents: 7,
    apiRelationships: 0,
    exportDependents: 1,
    impactLevel: "critical",
    impactScore: 100,
    reasons: [
      "7 indirect dependent files are affected.",
      "1 direct dependent file detected.",
      "1 export dependency detected.",
    ],
  },
  {
    file: "lib/ai/models.ts",
    directDependents: 3,
    indirectDependents: 9,
    apiRelationships: 2,
    exportDependents: 2,
    impactLevel: "high",
    impactScore: 82,
    reasons: [
      "Shared AI model configuration.",
      "Used by multiple API routes.",
      "Changes may affect AI functionality.",
    ],
  },
  {
    file: "components/document/UploadZone.tsx",
    directDependents: 2,
    indirectDependents: 4,
    apiRelationships: 0,
    exportDependents: 1,
    impactLevel: "medium",
    impactScore: 56,
    reasons: [
      "Used by document processing components.",
      "Moderate UI dependency impact.",
    ],
  },
];

function getImpactStyles(level: ImpactLevel) {
  switch (level) {
    case "critical":
      return {
        badge:
          "border-red-500/30 bg-red-500/10 text-red-300",
        dot: "bg-red-400",
      };

    case "high":
      return {
        badge:
          "border-orange-500/30 bg-orange-500/10 text-orange-300",
        dot: "bg-orange-400",
      };

    case "medium":
      return {
        badge:
          "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
        dot: "bg-yellow-400",
      };

    case "low":
      return {
        badge:
          "border-blue-500/30 bg-blue-500/10 text-blue-300",
        dot: "bg-blue-400",
      };
  }
}

export default function RepositoryImpactPage() {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState<
    ImpactLevel | "all"
  >("all");

  const filteredImpacts = useMemo(() => {
    return repositoryImpacts.filter((impact) => {
      const matchesSearch = impact.file
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesLevel =
        selectedLevel === "all" ||
        impact.impactLevel === selectedLevel;

      return matchesSearch && matchesLevel;
    });
  }, [search, selectedLevel]);

  const counts = {
    critical: repositoryImpacts.filter(
      (item) => item.impactLevel === "critical",
    ).length,

    high: repositoryImpacts.filter(
      (item) => item.impactLevel === "high",
    ).length,

    medium: repositoryImpacts.filter(
      (item) => item.impactLevel === "medium",
    ).length,

    low: repositoryImpacts.filter(
      (item) => item.impactLevel === "low",
    ).length,
  };

  const totalRelations = repositoryImpacts.reduce(
    (total, item) =>
      total +
      item.directDependents +
      item.indirectDependents +
      item.apiRelationships +
      item.exportDependents,
    0,
  );

  return (
    <main className="min-h-screen bg-[#080d15] text-white">
      <div className="mx-auto max-w-[1500px] px-6 py-8">

        {/* BACK */}
        <button
          type="button"
          onClick={() => router.push("/code-review")}
          className="mb-7 flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft size={17} />
          Back to Code Review
        </button>

        {/* HEADER */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#111720]">
          <div className="flex flex-col gap-6 p-7 md:flex-row md:items-start md:justify-between">

            <div className="flex items-start gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-orange-500/20 bg-orange-500/10">
                <GitBranch
                  size={29}
                  className="text-orange-400"
                />
              </div>

              <div>
                <h1 className="text-3xl font-bold text-white">
                  Repository Impact
                </h1>

                <p className="mt-3 text-base text-slate-400">
                  Analyze how changes affect connected files.
                </p>
              </div>
            </div>

            <div className="rounded-full border border-orange-500/30 bg-orange-500/10 px-6 py-2.5 text-base font-medium text-orange-200">
              {totalRelations} Relations
            </div>
          </div>

          <div className="border-t border-white/[0.06] p-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard
                icon={<AlertTriangle size={18} />}
                label="Critical Impact"
                value={counts.critical}
                valueClass="text-red-400"
              />

              <StatCard
                icon={<Network size={18} />}
                label="High Impact"
                value={counts.high}
                valueClass="text-orange-400"
              />

              <StatCard
                icon={<FolderTree size={18} />}
                label="Medium Impact"
                value={counts.medium}
                valueClass="text-yellow-400"
              />

              <StatCard
                icon={<FileCode2 size={18} />}
                label="Files Analyzed"
                value={repositoryImpacts.length}
                valueClass="text-cyan-400"
              />
            </div>
          </div>
        </section>

        {/* IMPACTED FILES */}
        <section className="mt-7 rounded-2xl border border-white/[0.08] bg-[#111720]">

          <div className="border-b border-white/[0.06] p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">

              <div>
                <h2 className="text-xl font-bold text-white">
                  Impacted Files
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  Files with dependency and change impact analysis.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">

                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                  />

                  <input
                    value={search}
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    placeholder="Search files..."
                    className="h-11 w-full rounded-xl border border-white/10 bg-[#080d15] pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-orange-500/40 sm:w-72"
                  />
                </div>

                <select
                  value={selectedLevel}
                  onChange={(event) =>
                    setSelectedLevel(
                      event.target.value as ImpactLevel | "all",
                    )
                  }
                  className="h-11 rounded-xl border border-white/10 bg-[#080d15] px-4 text-sm text-slate-300 outline-none focus:border-orange-500/40"
                >
                  <option value="all">All Impact Levels</option>
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-5">

            {filteredImpacts.length === 0 ? (
              <div className="rounded-xl border border-white/[0.06] bg-[#080d15] py-14 text-center text-sm text-slate-500">
                No impacted files found.
              </div>
            ) : (
              filteredImpacts.map((impact) => {
                const styles = getImpactStyles(
                  impact.impactLevel,
                );

                return (
                  <div
                    key={impact.file}
                    className="rounded-2xl border border-white/[0.07] bg-[#080d15] p-5 transition hover:border-orange-500/20"
                  >
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">

                      <div className="min-w-0 flex-1">

                        <div className="flex flex-wrap items-center gap-3">
                          <ChevronRight
                            size={18}
                            className="shrink-0 text-orange-400"
                          />

                          <p className="break-all font-mono text-sm font-semibold text-slate-200">
                            {impact.file}
                          </p>

                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${styles.badge}`}
                          >
                            {impact.impactLevel}
                          </span>
                        </div>

                        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">

                          <InfoBox
                            label="Direct"
                            value={impact.directDependents}
                          />

                          <InfoBox
                            label="Indirect"
                            value={impact.indirectDependents}
                          />

                          <InfoBox
                            label="API"
                            value={impact.apiRelationships}
                          />

                          <InfoBox
                            label="Exports"
                            value={impact.exportDependents}
                          />
                        </div>

                        <div className="mt-5 border-t border-white/[0.06] pt-4">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Impact Reasons
                          </p>

                          <div className="space-y-2">
                            {impact.reasons.map((reason) => (
                              <p
                                key={reason}
                                className="text-sm text-slate-400"
                              >
                                • {reason}
                              </p>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex min-w-[110px] flex-col items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 lg:items-center">
                        <span className="text-xs uppercase tracking-wider text-slate-500">
                          Impact Score
                        </span>

                        <span className="text-3xl font-bold text-white">
                          {impact.impactScore}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

function StatCard({
  icon,
  label,
  value,
  valueClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  valueClass: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#080d15] p-5">
      <div className="flex items-center gap-2 text-slate-500">
        {icon}

        <span className="text-xs font-semibold uppercase tracking-wider">
          {label}
        </span>
      </div>

      <p className={`mt-4 text-3xl font-bold ${valueClass}`}>
        {value}
      </p>
    </div>
  );
}

function InfoBox({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-xl font-bold text-slate-200">
        {value}
      </p>
    </div>
  );
}